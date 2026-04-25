const {
  getUserRoleInOrg,
  listEnterpriseMembers,
  readStore,
  roleAtLeast,
  upsertEnterpriseMember,
} = require("../../../lib/data-store");

function resolveRole(input) {
  const store = readStore();
  return getUserRoleInOrg(store, {
    organizationId: input.organizationId,
    userId: input.userId,
    email: input.email,
  });
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    const organizationId = String(req.query.organizationId || "").trim();
    const userId = String(req.query.userId || "").trim();
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!organizationId || !userId) {
      return res.status(400).json({ error: "organizationId and userId are required." });
    }
    const role = resolveRole({ organizationId, userId, email });
    if (!roleAtLeast(role, "viewer")) {
      return res.status(403).json({ error: "Forbidden." });
    }
    return res.status(200).json({ members: listEnterpriseMembers(organizationId), role });
  }

  if (req.method === "POST") {
    try {
      const { organizationId, actorUserId, actorEmail, email, role, fullName } = req.body || {};
      if (!organizationId || !actorUserId || !email) {
        return res.status(400).json({ error: "organizationId, actorUserId, and email are required." });
      }
      const actorRole = resolveRole({
        organizationId,
        userId: actorUserId,
        email: actorEmail || "",
      });
      if (!roleAtLeast(actorRole, "admin")) {
        return res.status(403).json({ error: "Admin or owner role required." });
      }

      const member = upsertEnterpriseMember({
        organizationId,
        email,
        role,
        fullName,
        invitedBy: actorEmail || "",
        actorUserId,
        actorEmail,
      });
      return res.status(201).json({ member });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to upsert member." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
