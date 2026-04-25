const { addReport, listReportsByUser } = require("../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }

    return res.status(200).json({
      reports: listReportsByUser(userId, { organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const payload = req.body || {};
      if (!payload.userId || !payload.pdfBase64) {
        return res.status(400).json({ error: "userId and pdfBase64 are required." });
      }
      const saved = addReport(payload);
      return res.status(201).json({ report: saved });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to save report." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
