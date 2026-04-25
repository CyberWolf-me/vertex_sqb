const { getWorkerStatus } = require("../../../lib/data-store");
const { processDueSchedules } = require("../../../lib/scheduler-engine");

export default async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).json(getWorkerStatus());
  }

  if (req.method === "POST") {
    try {
      const result = await processDueSchedules({
        workerId: "api-worker-status-trigger",
      });
      return res.status(200).json({
        ...getWorkerStatus(),
        runResult: result,
      });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to trigger worker cycle." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
