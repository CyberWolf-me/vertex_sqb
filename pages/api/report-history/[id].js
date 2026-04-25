const { asReportMeta, getReportById } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const reportId = String(req.query.id || "").trim();
  const userId = String(req.query.userId || "").trim();
  const organizationId = String(req.query.organizationId || "").trim();

  if (!reportId || !userId) {
    return res.status(400).json({ error: "report id and userId are required." });
  }

  const report = getReportById(reportId);
  if (!report) {
    return res.status(404).json({ error: "Report not found." });
  }

  if (report.userId !== userId && (!organizationId || report.organizationId !== organizationId)) {
    return res.status(403).json({ error: "Forbidden." });
  }

  return res.status(200).json({
    report: asReportMeta(report, true),
  });
}
