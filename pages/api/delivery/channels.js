const {
  createDeliveryChannel,
  listDeliveryChannelsByUser,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }
    return res.status(200).json({
      channels: listDeliveryChannelsByUser(userId, { organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const { userContext, enterpriseContext, name, type, config, active = true } = req.body || {};
      if (!userContext?.id) {
        return res.status(400).json({ error: "userContext is required." });
      }
      const channel = createDeliveryChannel({
        userId: userContext.id,
        organizationId: enterpriseContext?.organizationId || "",
        name,
        type,
        config,
        active,
      });
      return res.status(201).json({ channel });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create delivery channel." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
