const { updateConnectorSyncSchedule } = require("../../../lib/connector-sync");

export default async function handler(req, res) {
  if (req.method !== "PATCH") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { connectorId, userContext, enabled, frequency } = req.body || {};
    if (!connectorId || !userContext?.id) {
      return res.status(400).json({ error: "connectorId and userContext are required." });
    }
    const connector = updateConnectorSyncSchedule({
      connectorId,
      userId: userContext.id,
      enabled,
      frequency,
    });
    return res.status(200).json({ connector });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to update connector schedule." });
  }
}
