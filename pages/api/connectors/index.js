const {
  createConnector,
  listConnectorsByUser,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }
    return res.status(200).json({
      connectors: listConnectorsByUser(userId, { organizationId }),
    });
  }

  if (req.method === "POST") {
    try {
      const { userContext, enterpriseContext, name, type, config } = req.body || {};
      if (!userContext?.id || !type) {
        return res.status(400).json({ error: "userContext and connector type are required." });
      }
      const connector = createConnector({
        userId: userContext.id,
        userEmail: userContext.email || "",
        organizationId: enterpriseContext?.organizationId || "",
        name,
        type,
        config,
      });
      return res.status(201).json({ connector });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create connector." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
