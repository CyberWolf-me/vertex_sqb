const { asExcelVersionMeta, getExcelVersionById } = require("../../lib/data-store");

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function rowSignature(row, headers) {
  return safeArray(headers)
    .map((header) => `${header}=${JSON.stringify(row?.[header] ?? null)}`)
    .join("|");
}

function buildCountMap(rows, headers) {
  const counts = new Map();
  rows.forEach((row) => {
    const signature = rowSignature(row, headers);
    counts.set(signature, (counts.get(signature) || 0) + 1);
  });
  return counts;
}

function computeDelta(fromCounts, againstCounts) {
  let delta = 0;
  fromCounts.forEach((count, signature) => {
    const againstCount = againstCounts.get(signature) || 0;
    if (count > againstCount) delta += count - againstCount;
  });
  return delta;
}

function sampleRows(targetRows, targetHeaders, baselineCounts, sampleLimit = 3) {
  const baseline = new Map(baselineCounts);
  const picked = [];
  targetRows.forEach((row) => {
    if (picked.length >= sampleLimit) return;
    const signature = rowSignature(row, targetHeaders);
    const available = baseline.get(signature) || 0;
    if (available > 0) {
      baseline.set(signature, available - 1);
      return;
    }
    picked.push(row);
  });
  return picked;
}

function summarizeDifference(left, right) {
  const leftHeaders = safeArray(left.headers);
  const rightHeaders = safeArray(right.headers);
  const leftRows = safeArray(left.rows);
  const rightRows = safeArray(right.rows);

  const leftHeaderSet = new Set(leftHeaders);
  const rightHeaderSet = new Set(rightHeaders);

  const addedColumns = rightHeaders.filter((header) => !leftHeaderSet.has(header));
  const removedColumns = leftHeaders.filter((header) => !rightHeaderSet.has(header));

  const leftCounts = buildCountMap(leftRows, leftHeaders);
  const rightCounts = buildCountMap(rightRows, rightHeaders);

  const addedRows = computeDelta(rightCounts, leftCounts);
  const removedRows = computeDelta(leftCounts, rightCounts);
  const rowDelta = rightRows.length - leftRows.length;

  const bullets = [];
  bullets.push(`Rows changed by ${rowDelta >= 0 ? "+" : ""}${rowDelta}.`);
  bullets.push(`Added rows (content-level): ${addedRows}.`);
  bullets.push(`Removed rows (content-level): ${removedRows}.`);
  if (addedColumns.length || removedColumns.length) {
    bullets.push(`Columns changed: +${addedColumns.length} / -${removedColumns.length}.`);
  } else {
    bullets.push("Column schema is unchanged.");
  }

  return {
    rowDelta,
    addedRows,
    removedRows,
    addedColumns,
    removedColumns,
    bullets,
    sampleAddedRows: sampleRows(rightRows, rightHeaders, leftCounts),
    sampleRemovedRows: sampleRows(leftRows, leftHeaders, rightCounts),
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const leftId = String(req.query.leftId || "").trim();
  const rightId = String(req.query.rightId || "").trim();
  const userId = String(req.query.userId || "").trim();
  const organizationId = String(req.query.organizationId || "").trim();

  if (!leftId || !rightId || !userId) {
    return res.status(400).json({ error: "leftId, rightId, and userId are required." });
  }

  const left = getExcelVersionById(leftId);
  const right = getExcelVersionById(rightId);
  if (!left || !right) {
    return res.status(404).json({ error: "One or both excel versions not found." });
  }

  const canReadLeft = left.userId === userId || (organizationId && (left.organizationId || "") === organizationId);
  const canReadRight =
    right.userId === userId || (organizationId && (right.organizationId || "") === organizationId);
  if (!canReadLeft || !canReadRight) {
    return res.status(403).json({ error: "Forbidden." });
  }

  return res.status(200).json({
    left: asExcelVersionMeta(left, false),
    right: asExcelVersionMeta(right, false),
    comparison: summarizeDifference(left, right),
  });
}

