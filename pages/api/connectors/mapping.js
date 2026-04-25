const { readStore, writeStore } = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method !== "PATCH") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { connectorId, userContext, columnMapping } = req.body || {};
    if (!connectorId || !userContext?.id) {
      return res.status(400).json({ error: "connectorId and userContext are required." });
    }

    const store = readStore();
    const index = store.connectors.findIndex((connector) => connector.id === connectorId);
    if (index === -1) {
      return res.status(404).json({ error: "Connector not found." });
    }
    const connector = store.connectors[index];
    if (connector.userId !== userContext.id) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const nextMapping =
      typeof columnMapping === "object" && columnMapping
        ? Object.fromEntries(
            Object.entries(columnMapping).filter(
              ([source, target]) => String(source || "").trim() && String(target || "").trim(),
            ),
          )
        : {};

    store.connectors[index] = {
      ...connector,
      config: {
        ...(connector.config || {}),
        columnMapping: nextMapping,
      },
      updatedAt: new Date().toISOString(),
    };
    writeStore(store);

    return res.status(200).json({
      connector: store.connectors[index],
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to update connector mapping." });
  }
}
