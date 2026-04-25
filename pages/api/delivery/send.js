const {
  addDeliveryLog,
  getReportById,
} = require("../../../lib/data-store");
const { dispatchReportDeliveries } = require("../../../lib/delivery");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      userContext,
      enterpriseContext,
      reportId,
      deliveryConfig,
    } = req.body || {};
    if (!userContext?.id || !reportId) {
      return res.status(400).json({ error: "userContext and reportId are required." });
    }

    const report = getReportById(reportId);
    if (!report) {
      return res.status(404).json({ error: "Report not found." });
    }
    if (report.userId !== userContext.id && report.organizationId !== enterpriseContext?.organizationId) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const result = await dispatchReportDeliveries({
      userId: userContext.id,
      organizationId: enterpriseContext?.organizationId || "",
      report,
      deliveryConfig: deliveryConfig || {},
    });

    if (!result.logs.length) {
      addDeliveryLog({
        userId: userContext.id,
        organizationId: enterpriseContext?.organizationId || "",
        reportId,
        channelType: "none",
        status: "failed",
        recipientCount: 0,
        message: "No delivery channels selected.",
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Delivery failed." });
  }
}
