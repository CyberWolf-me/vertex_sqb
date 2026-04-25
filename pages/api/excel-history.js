const { addExcelVersion, listExcelVersionsByUser } = require("../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    const sourceKey = String(req.query.sourceKey || "").trim();
    const branch = String(req.query.branch || "").trim();
    const limit = Number(req.query.limit || 120);
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }

    return res.status(200).json({
      versions: listExcelVersionsByUser(userId, { organizationId, sourceKey, branch, limit }),
    });
  }

  if (req.method === "POST") {
    try {
      const payload = req.body || {};
      if (!payload.userId || !Array.isArray(payload.rows)) {
        return res.status(400).json({ error: "userId and rows are required." });
      }

      const version = addExcelVersion(payload);
      return res.status(201).json({ version });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create excel version." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
