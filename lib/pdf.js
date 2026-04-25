const PDFDocument = require("pdfkit");
const { ChartJSNodeCanvas } = require("chartjs-node-canvas");

const BASE_BRAND = {
  bankName: "Apex Bank",
  platformName: "Apex Bank Insight System",
  text: "#111827",
  muted: "#6B7280",
  line: "#D1D5DB",
  tagline: "Confidential Internal Banking Report",
  logoText: "AB",
};

const TEMPLATE_THEMES = {
  "financial-summary": {
    primary: "#0F3D7A",
    accent: "#1E6BD6",
    panel: "#EEF4FF",
    reportDescriptor: "Financial Summary - Treasury and Performance Review",
    chartLabel: "Revenue and Margin Trend",
  },
  "sales-report": {
    primary: "#7A2E0F",
    accent: "#D97706",
    panel: "#FFF6E8",
    reportDescriptor: "Sales Intelligence - Segment and Region Performance",
    chartLabel: "Sales Distribution and Trend",
  },
  "kpi-dashboard": {
    primary: "#0F5F4E",
    accent: "#059669",
    panel: "#EAFBF6",
    reportDescriptor: "KPI Dashboard - Performance Against Targets",
    chartLabel: "KPI Attainment View",
  },
  "accounting-overview": {
    primary: "#1E2A44",
    accent: "#3B82F6",
    panel: "#EFF3FA",
    reportDescriptor: "Accounting Overview - Internal Ledger Summary",
    chartLabel: "Accounting Performance Trend",
  },
  overview: {
    primary: "#334155",
    accent: "#6366F1",
    panel: "#F1F5F9",
    reportDescriptor: "General Overview - Cross-Functional Data Brief",
    chartLabel: "Primary Business Metric Trend",
  },
};

const STYLE_PRESETS = {
  default: {},
  slate: {
    primary: "#1F2937",
    accent: "#2563EB",
    panel: "#EEF2FF",
  },
  emerald: {
    primary: "#064E3B",
    accent: "#10B981",
    panel: "#ECFDF5",
  },
  amber: {
    primary: "#78350F",
    accent: "#D97706",
    panel: "#FFFBEB",
  },
};

function sanitizeColor(value, fallback) {
  const text = String(value || "").trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(text)) {
    return text;
  }
  return fallback;
}

function getTheme(templateId, branding, templateConfig) {
  const templateTheme = TEMPLATE_THEMES[templateId] || TEMPLATE_THEMES.overview;
  const preset = STYLE_PRESETS[String(branding?.stylePreset || "default")] || {};
  const styleOverrides = templateConfig?.styleOverrides || {};
  const descriptorOverride = templateConfig?.reportDescriptor || "";
  const chartLabelOverride = templateConfig?.chartLabel || "";

  return {
    ...BASE_BRAND,
    ...templateTheme,
    ...preset,
    bankName: String(branding?.companyName || BASE_BRAND.bankName).trim() || BASE_BRAND.bankName,
    platformName:
      String(branding?.platformName || BASE_BRAND.platformName).trim() || BASE_BRAND.platformName,
    tagline: String(branding?.tagline || BASE_BRAND.tagline).trim() || BASE_BRAND.tagline,
    logoText: String(branding?.logoText || BASE_BRAND.logoText)
      .replace(/\s+/g, "")
      .slice(0, 4)
      .toUpperCase() || BASE_BRAND.logoText,
    primary: sanitizeColor(
      branding?.primaryColor || styleOverrides.primary,
      preset.primary || templateTheme.primary
    ),
    accent: sanitizeColor(
      branding?.accentColor || styleOverrides.accent,
      preset.accent || templateTheme.accent
    ),
    panel: sanitizeColor(
      branding?.panelColor || styleOverrides.panel,
      preset.panel || templateTheme.panel
    ),
    reportDescriptor: descriptorOverride || templateTheme.reportDescriptor,
    chartLabel: chartLabelOverride || templateTheme.chartLabel,
  };
}

function buildChartConfig(theme, templateId, labels, values, chartTypeOverride) {
  const chartColors = [theme.accent, "#27AE60", "#F2994A", "#9B51E0", "#56CCF2", "#EF4444"];
  const base = {
    data: {
      labels,
      datasets: [
        {
          label: theme.chartLabel || "Primary Metric",
          data: values,
          borderWidth: 2,
          borderColor: theme.accent,
          backgroundColor: chartColors,
        },
      ],
    },
    options: {
      plugins: {
        legend: { display: true, position: "bottom" },
      },
      responsive: false,
    },
  };
  if (["line", "bar", "pie"].includes(chartTypeOverride)) {
    return { ...base, type: chartTypeOverride };
  }
  if (templateId === "kpi-dashboard") return { ...base, type: "pie" };
  if (templateId === "sales-report") return { ...base, type: "bar" };
  return { ...base, type: "line" };
}

async function renderChart(theme, templateId, labels, values, chartTypeOverride) {
  const chart = new ChartJSNodeCanvas({
    width: 780,
    height: 320,
    backgroundColour: "white",
  });
  const config = buildChartConfig(theme, templateId, labels, values, chartTypeOverride);
  return chart.renderToBuffer(config);
}

function pageBottom(doc) {
  return doc.page.height - doc.page.margins.bottom;
}

function ensureSpace(doc, needed) {
  if (doc.y + needed > pageBottom(doc)) {
    doc.addPage();
  }
}

function safeText(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toLocaleString() : "-";
  }
  return String(value);
}

function parseInsightSections(insights) {
  if (!Array.isArray(insights) || !insights.length) {
    return [{ title: "Summary", bullets: ["No AI insights available for this dataset."] }];
  }

  const sections = [];
  let current = { title: "Summary", bullets: [] };
  const pushCurrent = () => {
    if (current.bullets.length) sections.push(current);
  };

  insights.forEach((rawLine) => {
    const line = String(rawLine || "").trim();
    if (!line) return;
    if (line.endsWith(":") && !line.startsWith("-")) {
      pushCurrent();
      current = { title: line.slice(0, -1), bullets: [] };
      return;
    }
    if (line.toLowerCase().startsWith("compliance note:")) return;
    current.bullets.push(line.replace(/^\-\s*/, ""));
  });

  pushCurrent();
  if (!sections.length) {
    return [{ title: "Summary", bullets: insights.map((line) => String(line || "")).filter(Boolean) }];
  }
  return sections;
}

function kpiSnapshot(rows, chartValues) {
  const rowCount = rows.length;
  const columnCount = Object.keys(rows[0] || {}).length;
  const numericValues = chartValues.filter((value) => Number.isFinite(Number(value))).map(Number);
  const latestMetric = numericValues.length ? numericValues[numericValues.length - 1] : null;
  const averageMetric = numericValues.length
    ? numericValues.reduce((acc, value) => acc + value, 0) / numericValues.length
    : null;
  return {
    rowCount,
    columnCount,
    latestMetric,
    averageMetric,
  };
}

function renderKpiCard(doc, theme, x, y, width, height, title, value) {
  doc.roundedRect(x, y, width, height, 8).fillAndStroke(theme.panel, theme.line);
  doc.fillColor(theme.muted).fontSize(9).text(title, x + 10, y + 10, { width: width - 20 });
  doc.fillColor(theme.text).fontSize(14).text(value, x + 10, y + 30, { width: width - 20 });
}

function renderCoverPage(doc, theme, reportTitle, templateName, rows, chartValues, summaryStyle, filterStats) {
  const pageWidth = doc.page.width;
  const left = doc.page.margins.left;
  const usableWidth = pageWidth - left - doc.page.margins.right;

  doc.rect(0, 0, pageWidth, 178).fill(theme.primary);
  doc
    .roundedRect(pageWidth - 110, 24, 56, 56, 10)
    .fillAndStroke("#FFFFFF", "#FFFFFF");
  doc.fillColor(theme.primary).fontSize(18).text(theme.logoText, pageWidth - 96, 42, { width: 28, align: "center" });

  doc.fillColor("#FFFFFF").fontSize(13).text(theme.bankName, left, 28);
  doc.fillColor("#DBEAFE").fontSize(10).text(theme.platformName, left, 46);
  doc.fillColor("#FFFFFF").fontSize(24).text(reportTitle, left, 78, { width: usableWidth - 130 });
  doc.fillColor("#DBEAFE").fontSize(10).text(`Template: ${templateName}`, left, 140);
  doc.fillColor("#DBEAFE").fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, left + 220, 140);

  doc.y = 210;
  doc.fillColor(theme.text).fontSize(15).text(theme.tagline);
  doc.moveDown(0.4);
  doc
    .fontSize(11)
    .fillColor(theme.muted)
    .text(
      "Prepared by the analytics system from uploaded source data. " +
        "Use this report for internal strategy, planning, and performance review."
    );

  doc.moveDown(0.35);
  doc.fontSize(10).fillColor(theme.accent).text(theme.reportDescriptor);

  const snapshot = kpiSnapshot(rows, chartValues);
  const cardY = doc.y + 14;
  const cardGap = 12;
  const cardHeight = 68;
  const cardWidth = (usableWidth - cardGap * 3) / 4;
  renderKpiCard(doc, theme, left, cardY, cardWidth, cardHeight, "Rows Processed", String(snapshot.rowCount));
  renderKpiCard(
    doc,
    theme,
    left + (cardWidth + cardGap),
    cardY,
    cardWidth,
    cardHeight,
    "Columns Detected",
    String(snapshot.columnCount)
  );
  renderKpiCard(
    doc,
    theme,
    left + (cardWidth + cardGap) * 2,
    cardY,
    cardWidth,
    cardHeight,
    "Latest Metric",
    snapshot.latestMetric === null ? "N/A" : snapshot.latestMetric.toLocaleString()
  );
  renderKpiCard(
    doc,
    theme,
    left + (cardWidth + cardGap) * 3,
    cardY,
    cardWidth,
    cardHeight,
    "Average Metric",
    snapshot.averageMetric === null ? "N/A" : snapshot.averageMetric.toFixed(2)
  );

  doc.y = cardY + cardHeight + 22;
  doc.fillColor(theme.muted).fontSize(10).text(`Summary style: ${summaryStyle || "balanced"}`);

  if (filterStats) {
    const period = filterStats.startDate || filterStats.endDate
      ? `${filterStats.startDate || "..."} to ${filterStats.endDate || "..."}`
      : "No date filter";
    doc.moveDown(0.2);
    doc
      .fillColor(theme.muted)
      .fontSize(10)
      .text(`Filtered rows: ${filterStats.outputRows}/${filterStats.inputRows} | Period: ${period}`);
  }
}

function renderSectionHeader(doc, theme, title, subtitle) {
  doc.fillColor(theme.primary).fontSize(17).text(title);
  if (subtitle) {
    doc.moveDown(0.25).fillColor(theme.muted).fontSize(10).text(subtitle);
  }
  doc.moveDown(0.45);
  doc
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .strokeColor(theme.line)
    .stroke();
  doc.moveDown(0.7);
}

function renderNarrativeSections(doc, theme, sections) {
  renderSectionHeader(
    doc,
    theme,
    "Narrative Assessment",
    "AI-supported interpretation for internal decision making"
  );

  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  sections.forEach((section) => {
    const heading = section.title || "Section";
    const paragraph = section.bullets.join(" ");
    const previewHeight = doc.heightOfString(paragraph || "-", {
      width: contentWidth,
      lineGap: 3,
    });
    const required = 30 + Math.min(previewHeight, 95);
    ensureSpace(doc, required);

    doc.fillColor(theme.accent).fontSize(13).text(heading);
    doc.moveDown(0.2);
    doc.fillColor(theme.text).fontSize(11).text(paragraph || "No narrative content.", {
      width: contentWidth,
      lineGap: 3,
    });

    if (section.bullets.length > 1) {
      doc.moveDown(0.25);
      doc.fillColor(theme.muted).fontSize(10).text("Key points:");
      section.bullets.slice(0, 4).forEach((bullet) => {
        doc.fillColor("#374151").fontSize(10).text(`- ${bullet}`, { indent: 8 });
      });
    }
    doc.moveDown(0.7);
  });
}

async function renderChartSection(doc, theme, templateId, chartLabels, chartValues, chartTypeOverride) {
  doc.addPage();
  renderSectionHeader(
    doc,
    theme,
    "Visual Performance Review",
    "Template-specific metric chart for management interpretation"
  );

  if (!chartLabels.length || !chartValues.length) {
    doc.fillColor(theme.muted).fontSize(11).text("No chartable metric was detected in the uploaded dataset.");
    return;
  }

  const left = doc.page.margins.left;
  const maxWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const panelHeight = 300;
  ensureSpace(doc, panelHeight + 50);
  const panelY = doc.y;

  doc.roundedRect(left, panelY, maxWidth, panelHeight, 10).fillAndStroke(theme.panel, theme.line);
  doc.fillColor(theme.accent).fontSize(11).text(theme.chartLabel, left + 14, panelY + 12);

  const chartBuffer = await renderChart(theme, templateId, chartLabels, chartValues, chartTypeOverride);
  const chartPadding = 16;
  const chartTop = panelY + 34;
  const chartMaxWidth = maxWidth - chartPadding * 2;
  const chartMaxHeight = panelHeight - 50;
  const chartSourceWidth = 780;
  const chartSourceHeight = 320;
  const scale = Math.min(chartMaxWidth / chartSourceWidth, chartMaxHeight / chartSourceHeight);
  const chartDrawWidth = chartSourceWidth * scale;
  const chartDrawHeight = chartSourceHeight * scale;
  const chartX = left + (maxWidth - chartDrawWidth) / 2;

  doc.image(chartBuffer, chartX, chartTop, { width: chartDrawWidth, height: chartDrawHeight });
  doc.y = panelY + panelHeight + 12;

  const firstLabel = chartLabels[0];
  const lastLabel = chartLabels[chartLabels.length - 1];
  doc
    .fillColor(theme.muted)
    .fontSize(10)
    .text(`Observed period: ${safeText(firstLabel)} to ${safeText(lastLabel)}`);
}

async function createPdfBuffer({
  reportTitle,
  templateName,
  rows = [],
  insights,
  chartLabels,
  chartValues,
  templateId,
  templateConfig,
  branding,
  summaryStyle,
  filterStats,
}) {
  const theme = getTheme(templateId, branding, templateConfig);
  const includeNarrative = templateConfig?.sections?.narrative !== false;
  const includeChart = templateConfig?.sections?.chart !== false;
  const doc = new PDFDocument({ margin: 48, size: "A4" });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  const done = new Promise((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  renderCoverPage(
    doc,
    theme,
    reportTitle,
    templateName,
    rows,
    chartValues,
    summaryStyle,
    filterStats,
  );
  if (includeNarrative) {
    doc.addPage();
    renderNarrativeSections(doc, theme, parseInsightSections(insights));
  }
  if (includeChart) {
    await renderChartSection(
      doc,
      theme,
      templateId,
      chartLabels,
      chartValues,
      templateConfig?.chartType || templateConfig?.suggestedChart || ""
    );
  }

  doc.end();
  return done;
}

module.exports = {
  createPdfBuffer,
};
