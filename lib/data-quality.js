function toNumber(value) {
  const cast = Number(value);
  return Number.isFinite(cast) ? cast : null;
}

function normalizeRules(rules, headers) {
  const safeHeaders = Array.isArray(headers) ? headers : [];
  const raw = rules || {};
  const requiredColumns = Array.isArray(raw.requiredColumns)
    ? raw.requiredColumns.filter((name) => safeHeaders.includes(name))
    : [];
  const duplicateKeyColumns = Array.isArray(raw.duplicateKeyColumns)
    ? raw.duplicateKeyColumns.filter((name) => safeHeaders.includes(name))
    : [];
  return {
    requiredColumns,
    duplicateKeyColumns,
    maxMissingRatio: Number.isFinite(Number(raw.maxMissingRatio))
      ? Math.max(0, Math.min(1, Number(raw.maxMissingRatio)))
      : 0.2,
    outlierZScore: Number.isFinite(Number(raw.outlierZScore))
      ? Math.max(1.5, Math.min(6, Number(raw.outlierZScore)))
      : 3,
    blockOnIssues: raw.blockOnIssues !== false,
  };
}

function analyzeMissing(rows, requiredColumns, maxMissingRatio) {
  const issues = [];
  const stats = [];
  if (!requiredColumns.length) return { issues, stats };

  requiredColumns.forEach((column) => {
    let missing = 0;
    rows.forEach((row) => {
      const value = row[column];
      if (value === null || value === undefined || String(value).trim() === "") {
        missing += 1;
      }
    });
    const ratio = rows.length ? missing / rows.length : 0;
    stats.push({ column, missing, ratio });
    if (ratio > maxMissingRatio) {
      issues.push({
        type: "missing_values",
        severity: "high",
        column,
        message: `Column "${column}" has ${(ratio * 100).toFixed(1)}% missing values.`,
      });
    }
  });

  return { issues, stats };
}

function analyzeDuplicates(rows, keyColumns) {
  if (!keyColumns.length) return { issues: [], duplicateCount: 0 };
  const seen = new Set();
  let duplicates = 0;
  rows.forEach((row) => {
    const key = keyColumns.map((column) => String(row[column] ?? "")).join("||");
    if (seen.has(key)) {
      duplicates += 1;
    } else {
      seen.add(key);
    }
  });
  if (!duplicates) return { issues: [], duplicateCount: 0 };
  return {
    duplicateCount: duplicates,
    issues: [
      {
        type: "duplicate_rows",
        severity: "high",
        message: `${duplicates} duplicate row(s) detected by keys: ${keyColumns.join(", ")}.`,
      },
    ],
  };
}

function analyzeOutliers(rows, headers, outlierZScore) {
  const issues = [];
  const numericHeaders = headers.filter((header) =>
    rows.some((row) => Number.isFinite(toNumber(row[header]))),
  );

  numericHeaders.forEach((header) => {
    const values = rows
      .map((row) => toNumber(row[header]))
      .filter((value) => Number.isFinite(value));
    if (values.length < 6) return;
    const mean = values.reduce((acc, value) => acc + value, 0) / values.length;
    const variance =
      values.reduce((acc, value) => acc + (value - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance);
    if (!std) return;
    const outliers = values.filter((value) => Math.abs((value - mean) / std) >= outlierZScore);
    if (outliers.length) {
      issues.push({
        type: "outliers",
        severity: "medium",
        column: header,
        message: `${outliers.length} outlier value(s) detected in "${header}".`,
      });
    }
  });

  return { issues, numericHeaders };
}

function evaluateDataQuality(rows, columns, rules) {
  const headers = Array.isArray(columns) ? columns.map((column) => column.name) : [];
  const normalized = normalizeRules(rules, headers);

  const missing = analyzeMissing(rows, normalized.requiredColumns, normalized.maxMissingRatio);
  const duplicates = analyzeDuplicates(rows, normalized.duplicateKeyColumns);
  const outliers = analyzeOutliers(rows, headers, normalized.outlierZScore);

  const issues = [...missing.issues, ...duplicates.issues, ...outliers.issues];
  const blocked = normalized.blockOnIssues && issues.some((issue) => issue.severity === "high");

  return {
    blocked,
    rules: normalized,
    issues,
    stats: {
      rowCount: rows.length,
      headers,
      requiredColumnStats: missing.stats,
      duplicateCount: duplicates.duplicateCount,
      numericHeaders: outliers.numericHeaders,
    },
  };
}

module.exports = {
  evaluateDataQuality,
};
