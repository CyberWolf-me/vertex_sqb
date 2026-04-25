const { mergeExcelBranches } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const payload = req.body || {};
    if (!payload.userId || !payload.sourceKey || !payload.sourceBranch || !payload.targetBranch) {
      return res
        .status(400)
        .json({ error: "userId, sourceKey, sourceBranch, and targetBranch are required." });
    }

    const result = mergeExcelBranches(payload);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to merge excel branches." });
  }
}

