const { getConnectorById, readStore, writeStore } = require("./data-store");
const { loadConnectorDataset } = require("./connector-runtime");

function normalizeFrequency(frequency) {
  return frequency === "weekly" ? "weekly" : "daily";
}

function computeNextSyncAt(frequency, fromIso = new Date().toISOString()) {
  const base = new Date(fromIso).getTime();
  const delta = normalizeFrequency(frequency) === "weekly" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  return new Date(base + delta).toISOString();
}

function detectSchemaDrift(previousColumns, nextColumns) {
  const previous = Array.isArray(previousColumns) ? previousColumns : [];
  const next = Array.isArray(nextColumns) ? nextColumns : [];
  const previousMap = new Map(previous.map((column) => [String(column.name || ""), column.semanticType || "unknown"]));
  const nextMap = new Map(next.map((column) => [String(column.name || ""), column.semanticType || "unknown"]));

  const added = [];
  const removed = [];
  const changed = [];

  nextMap.forEach((type, name) => {
    if (!previousMap.has(name)) {
      added.push({ name, nextType: type });
      return;
    }
    const previousType = previousMap.get(name);
    if (previousType !== type) {
      changed.push({ name, previousType, nextType: type });
    }
  });

  previousMap.forEach((type, name) => {
    if (!nextMap.has(name)) {
      removed.push({ name, previousType: type });
    }
  });

  return {
    hasDrift: Boolean(added.length || removed.length || changed.length),
    added,
    removed,
    changed,
  };
}

async function syncConnectorById(input = {}) {
  const connectorId = String(input.connectorId || "").trim();
  const actorUserId = String(input.userId || "").trim();
  if (!connectorId || !actorUserId) {
    throw new Error("connectorId and userId are required.");
  }

  const connector = getConnectorById(connectorId);
  if (!connector) throw new Error("Connector not found.");
  if (connector.userId !== actorUserId) throw new Error("Forbidden.");

  const dataset = await loadConnectorDataset(connector);
  const store = readStore();
  const index = store.connectors.findIndex((entry) => entry.id === connectorId);
  if (index === -1) throw new Error("Connector not found.");

  const current = store.connectors[index];
  const previousColumns = current.lastSchema?.columns || [];
  const drift = detectSchemaDrift(previousColumns, dataset.columns);
  const nowIso = new Date().toISOString();
  const frequency = normalizeFrequency(current.syncSchedule?.frequency || "daily");
  const nextSyncAt = current.syncSchedule?.enabled ? computeNextSyncAt(frequency, nowIso) : "";

  const alert = drift.hasDrift
    ? {
        id: `drift_${Date.now()}`,
        connectorId: current.id,
        createdAt: nowIso,
        summary: `Schema drift detected for ${current.name}`,
        drift,
      }
    : null;

  const updated = {
    ...current,
    lastSyncAt: nowIso,
    nextSyncAt,
    lastSyncStatus: "success",
    lastSyncError: "",
    lastRowCount: dataset.rows.length,
    lastSchema: {
      headers: dataset.headers,
      columns: dataset.columns,
    },
    driftAlerts: alert ? [alert, ...(current.driftAlerts || [])].slice(0, 20) : current.driftAlerts || [],
    updatedAt: nowIso,
  };

  store.connectors[index] = updated;
  writeStore(store);

  return {
    connector: updated,
    drift,
    rowCount: dataset.rows.length,
  };
}

function updateConnectorSyncSchedule(input = {}) {
  const connectorId = String(input.connectorId || "").trim();
  const actorUserId = String(input.userId || "").trim();
  if (!connectorId || !actorUserId) {
    throw new Error("connectorId and userId are required.");
  }
  const store = readStore();
  const index = store.connectors.findIndex((entry) => entry.id === connectorId);
  if (index === -1) throw new Error("Connector not found.");
  const current = store.connectors[index];
  if (current.userId !== actorUserId) throw new Error("Forbidden.");

  const enabled = Boolean(input.enabled);
  const frequency = normalizeFrequency(input.frequency || current.syncSchedule?.frequency || "daily");
  const nowIso = new Date().toISOString();
  const nextSyncAt = enabled ? computeNextSyncAt(frequency, nowIso) : "";

  const updated = {
    ...current,
    syncSchedule: {
      enabled,
      frequency,
    },
    nextSyncAt,
    updatedAt: nowIso,
  };
  store.connectors[index] = updated;
  writeStore(store);
  return updated;
}

async function runDueConnectorSyncs(input = {}) {
  const userId = String(input.userId || "").trim();
  const organizationId = String(input.organizationId || "").trim();
  const store = readStore();
  const nowMs = Date.now();
  const due = store.connectors.filter((connector) => {
    if (userId && connector.userId !== userId) return false;
    if (organizationId && connector.organizationId !== organizationId) return false;
    if (!connector.syncSchedule?.enabled) return false;
    const nextSyncAt = new Date(connector.nextSyncAt || 0).getTime();
    return Number.isFinite(nextSyncAt) && nextSyncAt <= nowMs;
  });

  const results = [];
  for (const connector of due) {
    try {
      const result = await syncConnectorById({ connectorId: connector.id, userId: connector.userId });
      results.push({ connectorId: connector.id, status: "success", drift: result.drift.hasDrift });
    } catch (error) {
      results.push({ connectorId: connector.id, status: "failed", error: error.message });
    }
  }
  return { ran: results.length, results };
}

module.exports = {
  detectSchemaDrift,
  runDueConnectorSyncs,
  syncConnectorById,
  updateConnectorSyncSchedule,
};
