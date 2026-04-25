const XLSX = require("xlsx");

const ALIAS_MAP = {
  date: ["date", "month", "day", "period", "timestamp"],
  revenue: ["revenue", "income", "turnover"],
  expenses: ["expense", "expenses", "cost", "costs", "spend"],
  sales: ["sales", "units sold", "gmv", "orders"],
  category: ["category", "segment", "product category"],
  region: ["region", "market", "location", "territory"],
  kpi: ["kpi", "metric", "indicator"],
  actual: ["actual", "value", "current"],
  target: ["target", "goal", "planned"],
};

function normalizeHeader(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");
}

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

function hasLetters(text) {
  return /[a-zA-Z]/.test(text);
}

function isDateLike(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return true;
  const text = String(value || "").trim();
  if (!text) return false;
  const strictPatterns = [
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/,
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/,
    /^[A-Za-z]{3,9}\s+\d{1,2},\s+\d{4}$/,
    /^[A-Za-z]{3,9}\s+\d{4}$/,
  ];
  if (!strictPatterns.some((pattern) => pattern.test(text))) return false;
  const parsed = new Date(text);
  return !Number.isNaN(parsed.getTime());
}

function guessSemanticType(values) {
  const sample = values.filter((v) => v !== null && v !== undefined && v !== "").slice(0, 25);
  if (!sample.length) return "empty";

  let dateHits = 0;
  let percentHits = 0;
  let currencyHits = 0;
  let numberHits = 0;

  sample.forEach((value) => {
    if (value instanceof Date) {
      dateHits += 1;
      return;
    }
    const text = String(value).trim();
    if (text.includes("%")) percentHits += 1;
    if (/[$€£¥]/.test(text)) currencyHits += 1;
    const cleanText = String(text).replace(/[$€£¥,%\s,]/g, "");
    const numeric = Number(cleanText);
    if (!Number.isNaN(numeric)) numberHits += 1;
    if (isDateLike(text)) dateHits += 1;
  });

  const ratio = (count) => count / sample.length;

  if (ratio(dateHits) > 0.7) return "date";
  if (ratio(percentHits) > 0.5) return "percentage";
  if (ratio(currencyHits) > 0.3) return "currency";
  if (ratio(numberHits) > 0.7) return "number";
  return "text";
}

function normalizeValue(value, semanticType) {
  if (value === null || value === undefined || value === "") return null;
  if (semanticType === "number" || semanticType === "currency" || semanticType === "percentage") {
    const text = String(value).trim();
    if (hasLetters(text)) return text;
    const clean = Number(text.replace(/[$€£¥,%\s,]/g, ""));
    return Number.isNaN(clean) ? null : clean;
  }
  if (semanticType === "date") {
    const parsed = value instanceof Date ? value : new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString().slice(0, 10);
  }
  return String(value).trim();
}

function rowNonEmptyCount(row) {
  if (!Array.isArray(row)) return 0;
  return row.reduce((acc, cell) => acc + (isBlank(cell) ? 0 : 1), 0);
}

function toHeaderNames(rawRow) {
  return rawRow.map((header, idx) => {
    const text = String(header ?? "").trim();
    return text || `Column ${idx + 1}`;
  });
}

function scoreHeaderCandidate(matrix, rowIndex) {
  const row = matrix[rowIndex] || [];
  const nonEmpty = rowNonEmptyCount(row);
  if (nonEmpty < 2) return -1;
  const headers = toHeaderNames(row).slice(0, 80);
  const unique = new Set(headers.map((h) => normalizeHeader(h))).size;
  const headerLike = headers.filter((h) => hasLetters(h) && h.length <= 60).length;

  const previewRows = matrix.slice(rowIndex + 1, rowIndex + 8);
  const dataDensity =
    previewRows.reduce((acc, dataRow) => acc + Math.min(rowNonEmptyCount(dataRow), headers.length), 0) /
    Math.max(previewRows.length, 1);

  return nonEmpty * 2 + unique + headerLike + dataDensity;
}

function extractSheetTable(worksheet) {
  const matrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null, blankrows: false });
  if (!Array.isArray(matrix) || !matrix.length) return null;

  const maxScanRows = Math.min(matrix.length, 20);
  let bestHeaderIndex = -1;
  let bestScore = -1;
  for (let i = 0; i < maxScanRows; i += 1) {
    const score = scoreHeaderCandidate(matrix, i);
    if (score > bestScore) {
      bestScore = score;
      bestHeaderIndex = i;
    }
  }
  if (bestHeaderIndex === -1) return null;

  const headers = toHeaderNames(matrix[bestHeaderIndex] || []);
  const dataRows = matrix.slice(bestHeaderIndex + 1).filter((row) => rowNonEmptyCount(row) > 0);
  if (!dataRows.length) return null;

  const rows = dataRows.map((row) => {
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = row[idx] ?? null;
    });
    return record;
  });

  return { headers, rows };
}

function parseWorkbook(filePath) {
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  if (!workbook.SheetNames.length) {
    throw new Error("No sheets found in workbook.");
  }

  let selectedSheetName = "";
  let selectedTable = null;
  workbook.SheetNames.forEach((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];
    const table = extractSheetTable(worksheet);
    if (!table) return;
    const currentScore = table.rows.length * Math.max(table.headers.length, 1);
    const bestScore = selectedTable
      ? selectedTable.rows.length * Math.max(selectedTable.headers.length, 1)
      : -1;
    if (currentScore > bestScore) {
      selectedSheetName = sheetName;
      selectedTable = table;
    }
  });

  if (!selectedTable) {
    throw new Error("No usable tabular data found in workbook sheets.");
  }

  const { headers, rows } = selectedTable;

  const columns = headers.map((header) => {
    const values = rows.map((row) => row[header]);
    const semanticType = guessSemanticType(values);
    return {
      name: header,
      normalized: normalizeHeader(header),
      semanticType,
    };
  });

  const normalizedRows = rows.map((row) => {
    const output = {};
    columns.forEach((column) => {
      output[column.name] = normalizeValue(row[column.name], column.semanticType);
    });
    return output;
  });

  return {
    sheetName: selectedSheetName,
    headers,
    columns,
    rows: normalizedRows,
  };
}

function suggestMapping(columns, requiredFields) {
  const mapping = {};
  requiredFields.forEach((field) => {
    const aliases = ALIAS_MAP[field] || [field];
    const match = columns.find((column) => aliases.some((alias) => column.normalized.includes(alias)));
    mapping[field] = match ? match.name : "";
  });
  return mapping;
}

module.exports = {
  parseWorkbook,
  suggestMapping,
};
