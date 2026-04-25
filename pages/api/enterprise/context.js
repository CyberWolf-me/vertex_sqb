const {
  ensureEnterpriseContext,
  listAuditLogs,
  listEnterpriseMembers,
  listReportsByUser,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const payload = req.method === "POST" ? req.body || {} : req.query || {};
    const userId = String(payload.userId || payload?.userContext?.id || "").trim();
    const email = String(payload.email || payload?.userContext?.email || "").trim().toLowerCase();
    const fullName = String(payload.fullName || payload?.userContext?.fullName || "").trim();
    if (!userId || !email) {
      return res.status(400).json({ error: "userId and email are required." });
    }

    const context = ensureEnterpriseContext({ userId, email, fullName });
    const reports = listReportsByUser(userId, { organizationId: context.organization.id });

    return res.status(200).json({
      context: {
        organizationId: context.organization.id,
        organizationName: context.organization.name,
        workspaceId: context.workspace.id,
        workspaceName: context.workspace.name,
        role: context.role,
        policy: context.policy,
      },
      members: listEnterpriseMembers(context.organization.id),
      recentAudit: listAuditLogs({ organizationId: context.organization.id, limit: 50 }),
      reportCount: reports.length,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to load enterprise context." });
  }
}
