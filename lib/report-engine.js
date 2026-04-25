const { generateInsights } = require("./insights");
const { suggestMapping } = require("./excel");
const { createPdfBuffer } = require("./pdf");
const { generateVertexInsights } = require("./vertex-insights");
const { evaluateDataQuality } = require("./data-quality");
const { listAllTemplates } = require("./template-catalog");

const ALLOWED_SUMMARY_STYLES = new Set(["balanced", "executive", "technical", "actionable"]);

function detectTemplate(columns, templatePreference = "auto", input = {}) {
  const templates = listAllTemplates({
    userId: input.userId || "",
    organizationId: input.organizationId || "",
  });

  if (templatePreference && templatePreference !== "auto") {
    const chosen = templates.find((item) => item.id === templatePreference);
    if (chosen) return chosen;
  }

  const normalized = columns.map((column) => column.normalized || "");
  const hasAny = (tokens) => tokens.some((token) => normalized.some((name) => name.includes(token)));

  if (hasAny(["expense", "revenue", "income", "cost"])) {
    return templates.find((item) => item.id === "accounting-overview");
  }
  if (hasAny(["sales", "region", "category"])) {
    return templates.find((item) => item.id === "sales-report");
  }
  if (hasAny(["kpi", "target", "actual", "metric"])) {
    return templates.find((item) => item.id === "kpi-dashboard");
  }
  return templates.find((item) => item.id === "overview") || templates[0] || null;
}

function firstNumericColumn(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  for (const header of headers) {
    const hit = rows.some((row) => Number.isFinite(Number(row[header])));
    if (hit) return header;
  }
  return headers[0] || "";
}

function metricSeries(rows, mapping, templateId) {
  if (templateId === "financial-summary") {
    return rows.map((row) => Number(row[mapping.revenue]) || 0);
  }
  if (templateId === "sales-report") {
    return rows.map((row) => Number(row[mapping.sales]) || 0);
  }
  if (templateId === "kpi-dashboard") {
    return rows.map((row) => {
      const actual = Number(row[mapping.actual]) || 0;
      const target = Number(row[mapping.target]) || 1;
      return (actual / target) * 100;
    });
  }
  if (templateId === "accounting-overview") {
    const revenueKey = mapping.revenue || firstNumericColumn(rows);
    return rows.map((row) => Number(row[revenueKey]) || 0);
  }
  const main = firstNumericColumn(rows);
  return rows.map((row) => Number(row[main]) || 0);
}

function parseIsoDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function normalizeColumnArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => String(entry || "").trim())
    .filter(Boolean);
}

function applyFilters(rows, columns, filters) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const safeColumns = Array.isArray(columns) ? columns : [];
  const filterSpec = filters || {};

  const includeColumns = normalizeColumnArray(filterSpec.includeColumns);
  const excludeColumns = normalizeColumnArray(filterSpec.excludeColumns);
  const includeSet = new Set(includeColumns);
  const excludeSet = new Set(excludeColumns);

  const allHeaders = safeColumns.map((column) => column.name);
  let selectedHeaders = allHeaders;

  if (includeSet.size) {
    selectedHeaders = allHeaders.filter((header) => includeSet.has(header));
  }

  if (excludeSet.size) {
    selectedHeaders = selectedHeaders.filter((header) => !excludeSet.has(header));
  }

  if (!selectedHeaders.length) {
    selectedHeaders = allHeaders;
  }

  const startDate = parseIsoDate(filterSpec.startDate);
  const endDate = parseIsoDate(filterSpec.endDate);
  const dateColumn =
    filterSpec.dateColumn && allHeaders.includes(filterSpec.dateColumn) ? filterSpec.dateColumn : "";

  const mappedRows = safeRows
    .map((row) => {
      const mapped = {};
      selectedHeaders.forEach((header) => {
        mapped[header] = row[header];
      });
      return mapped;
    })
    .filter((row) => {
      if (!dateColumn || (!startDate && !endDate)) return true;
      const raw = row[dateColumn] ?? null;
      const parsed = raw ? new Date(raw) : null;
      if (!parsed || Number.isNaN(parsed.getTime())) return false;
      if (startDate && parsed < startDate) return false;
      if (endDate && parsed > endDate) return false;
      return true;
    });

  const mappedColumns = safeColumns.filter((column) => selectedHeaders.includes(column.name));

  return {
    rows: mappedRows,
    columns: mappedColumns,
    stats: {
      inputRows: safeRows.length,
      outputRows: mappedRows.length,
      droppedRows: Math.max(0, safeRows.length - mappedRows.length),
      activeColumns: selectedHeaders,
      includeColumns,
      excludeColumns,
      dateColumn,
      startDate: filterSpec.startDate || "",
      endDate: filterSpec.endDate || "",
    },
  };
}

async function generateReportArtifact(input) {
  const {
    rows,
    columns,
    templateId,
    templatePreference,
    mapping: incomingMapping,
    title,
    summaryStyle = "balanced",
    useAI = true,
    strictAI = false,
    branding,
    filters,
    qualityRules,
    userId,
    organizationId,
  } = input || {};

  if (!rows?.length || !columns?.length) {
    throw new Error("Missing required payload fields.");
  }

  const template = detectTemplate(columns, templatePreference || templateId || "auto", {
    userId,
    organizationId,
  });
  if (!template) {
    throw new Error("Invalid template selected.");
  }

  const filtered = applyFilters(rows, columns, filters);
  if (!filtered.rows.length) {
    throw new Error("Filters removed all rows. Broaden date range or column selection.");
  }

  const qualityReport = evaluateDataQuality(filtered.rows, filtered.columns, qualityRules || {});
  if (qualityReport.blocked) {
    const message = qualityReport.issues.map((issue) => issue.message).join(" ");
    throw new Error(`Quality guardrail blocked report generation. ${message}`);
  }

  const suggested = suggestMapping(filtered.columns, template.requiredFields || []);
  const mapping = { ...suggested, ...(incomingMapping || {}) };
  const resolvedSummaryStyle = ALLOWED_SUMMARY_STYLES.has(summaryStyle) ? summaryStyle : "balanced";

  let insights = generateInsights({ rows: filtered.rows, templateId: template.id, mapping });
  let insightEngine = "rules";
  let aiError = "";

  if (useAI) {
    try {
      const aiInsights = await generateVertexInsights({
        templateName: template.name,
        title,
        rows: filtered.rows,
        columns: filtered.columns,
        summaryStyle: resolvedSummaryStyle,
      });
      if (aiInsights?.length) {
        insights = aiInsights;
        insightEngine = "vertex";
      }
    } catch (error) {
      aiError = error?.message || "Unknown AI error";
      if (strictAI) {
        throw new Error(`Vertex AI failed while strictAI is enabled. ${aiError}`);
      }
    }
  }

  const dateField = mapping.date || Object.keys(filtered.rows[0])[0];
  const labels = filtered.rows
    .slice(0, 12)
    .map((row, index) => row[dateField] || `Row ${index + 1}`);
  const values = metricSeries(filtered.rows.slice(0, 12), mapping, template.id);

  const pdfBuffer = await createPdfBuffer({
    reportTitle: title || "Automated Report",
    templateName: template.name,
    rows: filtered.rows,
    insights,
    chartLabels: labels,
    chartValues: values,
    templateId: template.id,
    templateConfig: template,
    branding,
    summaryStyle: resolvedSummaryStyle,
    filterStats: filtered.stats,
  });

  return {
    insights,
    insightEngine,
    aiError,
    summaryStyle: resolvedSummaryStyle,
    suggestedMapping: suggested,
    detectedTemplate: template,
    qualityReport,
    pdfBuffer,
    filename: `${template.id}-report.pdf`,
    rowCount: rows.length,
    filteredRowCount: filtered.rows.length,
    filteredColumns: filtered.columns,
    filteredRows: filtered.rows,
    filterStats: filtered.stats,
  };
}

module.exports = {
  ALLOWED_SUMMARY_STYLES,
  applyFilters,
  detectTemplate,
  generateReportArtifact,
};
