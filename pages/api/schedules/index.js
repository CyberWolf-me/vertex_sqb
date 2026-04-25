const {
  createSchedule,
  listJobs,
  listSchedulesByUser,
  updateSchedule,
} = require("../../../lib/data-store");

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = String(req.query.userId || "").trim();
    const organizationId = String(req.query.organizationId || "").trim();
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }
    return res.status(200).json({
      schedules: listSchedulesByUser(userId, { organizationId }),
      jobs: listJobs({ userId, limit: 60 }),
    });
  }

  if (req.method === "POST") {
    try {
      const {
        userContext,
        enterpriseContext,
        name,
        frequency,
        payload,
        sourceFileName,
        startImmediately = false,
        deliveryConfig,
      } = req.body || {};
      if (!userContext?.id || !payload?.rows?.length || !payload?.columns?.length) {
        return res.status(400).json({ error: "userContext and dataset payload are required." });
      }

      const schedule = createSchedule({
        userId: userContext.id,
        userEmail: userContext.email || "",
        organizationId: enterpriseContext?.organizationId || "",
        workspaceId: enterpriseContext?.workspaceId || "",
        name,
        frequency,
        sourceFileName,
        startImmediately,
        payload,
        deliveryConfig,
      });

      return res.status(201).json({ schedule });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to create schedule." });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { id, userId, name, frequency, active, deliveryConfig } = req.body || {};
      if (!id || !userId) {
        return res.status(400).json({ error: "id and userId are required." });
      }

      const schedule = updateSchedule({
        id,
        userId,
        name,
        frequency,
        active,
        deliveryConfig,
      });
      return res.status(200).json({ schedule });
    } catch (error) {
      return res.status(500).json({ error: error.message || "Failed to update schedule." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
