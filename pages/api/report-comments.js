const {
  addReportComment,
  listReportComments,
  updateReportComment,
} = require("../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const reportId = String(req.query.reportId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!reportId && !organizationId) {
      return res.status(400).json({ error: "reportId or organizationId is required." });
    }
    return res.status(200).json({
      comments: listReportComments({ reportId, organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const { reportId, authorUserId, authorEmail, anchorKey, content, slaHours } = req.body || {};
      if (!reportId || !authorUserId || !content) {
        return res.status(400).json({ error: "reportId, authorUserId and content are required." });
      }
      const comment = addReportComment({
        reportId,
        authorUserId,
        authorEmail,
        anchorKey,
        content,
        slaHours,
      });
      return res.status(201).json({ comment });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to add comment." });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { commentId, status, content, actorUserId, actorEmail } = req.body || {};
      if (!commentId) return res.status(400).json({ error: "commentId is required." });
      if (!actorUserId && !actorEmail) {
        return res.status(400).json({ error: "actorUserId or actorEmail is required." });
      }
      const comment = updateReportComment({
        commentId,
        status,
        content,
        actorUserId,
        actorEmail,
      });
      return res.status(200).json({ comment });
    } catch (error) {
      const message = error.message || "Failed to update comment.";
      if (message === "Forbidden.") {
        return res.status(403).json({ error: message });
      }
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
