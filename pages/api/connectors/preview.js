const { getConnectorById } = require("../../../lib/data-store");
const { loadConnectorDataset } = require("../../../lib/connector-runtime");

function applyColumnMapping(dataset, mapping) {
  const mapEntries = Object.entries(mapping || {}).filter(
    ([source, target]) => String(source || "").trim() && String(target || "").trim(),
  );
  if (!mapEntries.length) return dataset;

  const mappedRows = dataset.rows.map((row) => {
    const next = { ...row };
    mapEntries.forEach(([source, target]) => {
      if (Object.prototype.hasOwnProperty.call(next, source)) {
        next[target] = next[source];
        delete next[source];
      }
    });
    return next;
  });

  const headers = Object.keys(mappedRows[0] || {});
  return {
    ...dataset,
    headers,
    columns: headers.map((name) => {
      const prior = dataset.columns.find((column) => column.name === name);
      return (
        prior || {
          name,
          normalized: String(name).toLowerCase().replace(/[_-]+/g, " "),
          semanticType: "text",
        }
      );
    }),
    rows: mappedRows,
  };
}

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

    const rawDataset = await loadConnectorDataset(connector);
    const dataset = applyColumnMapping(rawDataset, connector?.config?.columnMapping || {});
    return res.status(200).json({
      fileName: `${connector.name}.connector`,
      sheetName: connector.type,
      preview: dataset.rows.slice(0, 8),
      columns: dataset.columns,
      headers: dataset.headers,
      rowCount: dataset.rows.length,
      allRows: dataset.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to preview connector." });
  }
}
