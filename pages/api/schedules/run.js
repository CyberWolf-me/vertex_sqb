const { processDueSchedules } = require("../../../lib/scheduler-engine");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const userContext = req.body?.userContext || {};
    const enterpriseContext = req.body?.enterpriseContext || {};
    const result = await processDueSchedules({
      workerId: "api-manual-runner",
      userId: String(userContext.id || "").trim(),
      organizationId: String(enterpriseContext.organizationId || "").trim(),
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({
      error: error.message || "Failed to run schedules.",
    });
  }
}
