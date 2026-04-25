const {
  asReportMeta,
  getReportById,
  updateReportWorkflow,
} = require("../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const reportId = String(req.query.reportId || "").trim();
    const userId = String(req.query.userId || "").trim();
    if (!reportId || !userId) {
      return res.status(400).json({ error: "reportId and userId are required." });
    }
    const report = getReportById(reportId);
    if (!report) {
      return res.status(404).json({ error: "Report not found." });
    }
    if (report.userId !== userId && report.organizationId !== String(req.query.organizationId || "").trim()) {
      return res.status(403).json({ error: "Forbidden." });
    }
    return res.status(200).json({ report: asReportMeta(report, false) });
  }

  if (req.method === "PATCH") {
    try {
      const { reportId, action, userContext, comment, reviewers } = req.body || {};
      if (!reportId || !action || !userContext?.id) {
        return res.status(400).json({ error: "reportId, action, and userContext are required." });
      }
      const report = updateReportWorkflow({
        reportId,
        action,
        actorUserId: userContext.id,
        actorEmail: userContext.email || "",
        comment,
        reviewers,
      });
      return res.status(200).json({ report });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Workflow update failed." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
