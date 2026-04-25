const { asReportMeta, getReportById } = require("../../lib/data-store");

function summarizeDifference(left, right) {
  const rowDelta = (right.filteredRowCount || right.rowCount || 0) - (left.filteredRowCount || left.rowCount || 0);
  const insightDelta = (right.insightCount || 0) - (left.insightCount || 0);
  const templateChanged = left.templateId !== right.templateId;
  const styleChanged = left.summaryStyle !== right.summaryStyle;

  const leftInsights = new Set(Array.isArray(left.insights) ? left.insights : []);
  const rightInsights = new Set(Array.isArray(right.insights) ? right.insights : []);
  const addedInsights = [...rightInsights].filter((insight) => !leftInsights.has(insight)).slice(0, 6);
  const removedInsights = [...leftInsights].filter((insight) => !rightInsights.has(insight)).slice(0, 6);

  const bullets = [];
  bullets.push(`Rows changed by ${rowDelta >= 0 ? "+" : ""}${rowDelta}.`);
  bullets.push(`Insight count changed by ${insightDelta >= 0 ? "+" : ""}${insightDelta}.`);
  if (templateChanged) bullets.push(`Template changed from ${left.templateName} to ${right.templateName}.`);
  if (styleChanged) bullets.push(`Summary style changed from ${left.summaryStyle} to ${right.summaryStyle}.`);
  if (!templateChanged && !styleChanged) bullets.push("Template and summary style remained consistent.");

  return {
    rowDelta,
    insightDelta,
    templateChanged,
    styleChanged,
    addedInsights,
    removedInsights,
    insightDiffHighlights: {
      added: addedInsights.map((value) => ({ type: "added", value })),
      removed: removedInsights.map((value) => ({ type: "removed", value })),
    },
    bullets,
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

  const left = getReportById(leftId);
  const right = getReportById(rightId);
  if (!left || !right) {
    return res.status(404).json({ error: "One or both reports not found." });
  }

  const allowedLeft = left.userId === userId || (organizationId && left.organizationId === organizationId);
  const allowedRight = right.userId === userId || (organizationId && right.organizationId === organizationId);
  if (!allowedLeft || !allowedRight) {
    return res.status(403).json({ error: "Forbidden." });
  }

  return res.status(200).json({
    left: asReportMeta(left, false),
    right: asReportMeta(right, false),
    comparison: summarizeDifference(left, right),
  });
}
