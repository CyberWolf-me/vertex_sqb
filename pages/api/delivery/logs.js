const { listDeliveryLogs } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const userId = String(req.query.userId || "").trim();
  const organizationId = String(req.query.organizationId || "").trim();
  if (!userId && !organizationId) {
    return res.status(400).json({ error: "userId or organizationId is required." });
  }

  return res.status(200).json({
    logs: listDeliveryLogs({
      userId,
      organizationId,
      limit: req.query.limit || 100,
    }),
  });
}
