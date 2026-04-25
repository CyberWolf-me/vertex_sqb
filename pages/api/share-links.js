const { createShare, listSharesForPrincipal, revokeShare } = require("../../lib/data-store");

function normalizeMembers(rawMembers) {
  if (!Array.isArray(rawMembers)) return [];
  return rawMembers
    .map((member) => ({
      email: String(member.email || "").trim().toLowerCase(),
      role: ["viewer", "editor"].includes(member.role) ? member.role : "viewer",
    }))
    .filter((member) => member.email);
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const email = String(req.query.email || "").trim().toLowerCase();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId && !email) {
      return res.status(400).json({ error: "userId or email is required." });
    }

    return res.status(200).json({
      shares: listSharesForPrincipal({ userId, email, organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const {
        reportId,
        ownerUserId,
        ownerEmail,
        members,
        allowAnyone = false,
        expiresInDays = 30,
      } = req.body || {};

      if (!reportId || !ownerUserId) {
        return res.status(400).json({ error: "reportId and ownerUserId are required." });
      }

      const share = createShare({
        reportId,
        ownerUserId,
        ownerEmail,
        members: normalizeMembers(members),
        allowAnyone,
        expiresInDays,
      });

      return res.status(201).json({
        share: {
          id: share.id,
          token: share.token,
          reportId: share.reportId,
          allowAnyone: share.allowAnyone,
          createdAt: share.createdAt,
          expiresAt: share.expiresAt,
        },
      });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create share link." });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { shareId, ownerUserId } = req.body || {};
      if (!shareId || !ownerUserId) {
        return res.status(400).json({ error: "shareId and ownerUserId are required." });
      }
      const share = revokeShare({ shareId, ownerUserId });
      return res.status(200).json({
        share: {
          id: share.id,
          revokedAt: share.revokedAt,
        },
      });
    } catch (error) {
      const message = error.message || "Failed to update share.";
      if (message.includes("Only owner")) return res.status(403).json({ error: message });
      if (message.includes("not found")) return res.status(404).json({ error: message });
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
