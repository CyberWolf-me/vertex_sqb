const { createExcelBranch, listExcelBranches } = require("../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    const sourceKey = String(req.query.sourceKey || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }

    return res.status(200).json({
      branches: listExcelBranches({ userId, organizationId, sourceKey }),
    });
  }

  if (req.method === "POST") {
    try {
      const payload = req.body || {};
      if (!payload.userId || !payload.sourceKey || !payload.newBranch) {
        return res.status(400).json({ error: "userId, sourceKey, and newBranch are required." });
      }

      const branch = createExcelBranch(payload);
      return res.status(201).json({ branch });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create excel branch." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}

