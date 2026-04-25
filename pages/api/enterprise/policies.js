const {
  getEnterprisePolicy,
  getUserRoleInOrg,
  readStore,
  roleAtLeast,
  updateEnterprisePolicy,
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
    if (!organizationId) {
      return res.status(400).json({ error: "organizationId is required." });
    }
    return res.status(200).json({ policy: getEnterprisePolicy(organizationId) });
  }

  if (req.method === "PATCH") {
    try {
      const {
        organizationId,
        actorUserId,
        actorEmail,
        ssoRequired,
        mfaRequired,
        retentionDays,
      } = req.body || {};
      if (!organizationId || !actorUserId) {
        return res.status(400).json({ error: "organizationId and actorUserId are required." });
      }

      const role = resolveRole({
        organizationId,
        userId: actorUserId,
        email: actorEmail || "",
      });
      if (!roleAtLeast(role, "admin")) {
        return res.status(403).json({ error: "Admin or owner role required." });
      }

      const policy = updateEnterprisePolicy({
        organizationId,
        actorUserId,
        actorEmail,
        ssoRequired,
        mfaRequired,
        retentionDays,
      });
      return res.status(200).json({ policy });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to update policy." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
