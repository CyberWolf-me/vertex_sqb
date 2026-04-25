const {
  getUserRoleInOrg,
  listAuditLogs,
  readStore,
  roleAtLeast,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const organizationId = String(req.query.organizationId || "").trim();
  const userId = String(req.query.userId || "").trim();
  const email = String(req.query.email || "").trim().toLowerCase();
  const limit = Number(req.query.limit || 150);
  if (!organizationId || !userId) {
    return res.status(400).json({ error: "organizationId and userId are required." });
  }

  const role = getUserRoleInOrg(readStore(), { organizationId, userId, email });
  if (!roleAtLeast(role, "editor")) {
    return res.status(403).json({ error: "Editor+ role required." });
  }

  return res.status(200).json({
    logs: listAuditLogs({ organizationId, limit }),
    role,
  });
}
