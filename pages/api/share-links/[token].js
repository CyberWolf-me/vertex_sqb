const { asReportMeta, getShareWithReport, resolveShareRole } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = String(req.query.token || "").trim();
  const userId = String(req.query.userId || "").trim();
  const email = String(req.query.email || "").trim().toLowerCase();

  if (!token) {
    return res.status(400).json({ error: "token is required." });
  }

  const payload = getShareWithReport(token);
  if (!payload) {
    return res.status(404).json({ error: "Share link not found." });
  }

  const role = resolveShareRole(payload.share, { userId, email });
  if (role === "none") {
    return res.status(403).json({ error: "Access denied for this shared report." });
  }

  return res.status(200).json({
    role,
    share: {
      id: payload.share.id,
      token: payload.share.token,
      allowAnyone: payload.share.allowAnyone,
      createdAt: payload.share.createdAt,
      expiresAt: payload.share.expiresAt || "",
      revokedAt: payload.share.revokedAt || "",
    },
    report: asReportMeta(payload.report, true),
  });
}
