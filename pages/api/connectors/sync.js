const { runDueConnectorSyncs, syncConnectorById } = require("../../../lib/connector-sync");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { connectorId, userContext, enterpriseContext, runDue } = req.body || {};
    if (!userContext?.id) {
      return res.status(400).json({ error: "userContext is required." });
    }

    if (runDue) {
      const result = await runDueConnectorSyncs({
        userId: userContext.id,
        organizationId: enterpriseContext?.organizationId || "",
      });
      return res.status(200).json(result);
    }

    if (!connectorId) {
      return res.status(400).json({ error: "connectorId is required." });
    }

    const result = await syncConnectorById({
      connectorId,
      userId: userContext.id,
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Connector sync failed." });
  }
}
