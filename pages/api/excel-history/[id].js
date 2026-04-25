const { asExcelVersionMeta, getExcelVersionById } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const versionId = String(req.query.id || "").trim();
  const userId = String(req.query.userId || "").trim();
  const organizationId = String(req.query.organizationId || "").trim();

  if (!versionId || !userId) {
    return res.status(400).json({ error: "version id and userId are required." });
  }

  const version = getExcelVersionById(versionId);
  if (!version) {
    return res.status(404).json({ error: "Excel version not found." });
  }

  if (version.userId !== userId && (!organizationId || (version.organizationId || "") !== organizationId)) {
    return res.status(403).json({ error: "Forbidden." });
  }

  return res.status(200).json({
    version: asExcelVersionMeta(version, true),
  });
}

