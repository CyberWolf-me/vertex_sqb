const { getConnectorById } = require("../../../lib/data-store");
const { discoverConnectorSchema } = require("../../../lib/connector-runtime");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { connectorId, userContext } = req.body || {};
    if (!connectorId || !userContext?.id) {
      return res.status(400).json({ error: "connectorId and userContext are required." });
    }

    const connector = getConnectorById(connectorId);
    if (!connector) {
      return res.status(404).json({ error: "Connector not found." });
    }
    if (connector.userId !== userContext.id) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const schema = await discoverConnectorSchema(connector);
    return res.status(200).json(schema);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Schema discovery failed." });
  }
}
