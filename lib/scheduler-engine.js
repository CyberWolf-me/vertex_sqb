const {
  addReport,
  claimNextJob,
  completeJob,
  enqueueDueScheduleJobs,
  failJob,
  getWorkerStatus,
  listDueSchedules,
  markScheduleRunResult,
  readStore,
  updateWorkerHeartbeat,
} = require("./data-store");
const { dispatchReportDeliveries } = require("./delivery");
const { generateReportArtifact } = require("./report-engine");

async function runSingleSchedule(schedule) {
  const payload = schedule.payload || {};
  const artifact = await generateReportArtifact({
    rows: payload.rows,
    columns: payload.columns,
    templateId: payload.templateId,
    templatePreference: payload.templatePreference,
    mapping: payload.mapping,
    title: payload.title || schedule.name,
    summaryStyle: payload.summaryStyle || "balanced",
    useAI: true,
    strictAI: false,
    branding: payload.branding,
    filters: payload.filters,
    qualityRules: payload.qualityRules || {},
    userId: schedule.userId,
    organizationId: schedule.organizationId || "",
  });

  const report = addReport({
    userId: schedule.userId,
    userEmail: schedule.userEmail,
    organizationId: schedule.organizationId || "",
    workspaceId: schedule.workspaceId || "",
    title: payload.title || schedule.name,
    templateId: artifact.detectedTemplate.id,
    templateName: artifact.detectedTemplate.name,
    summaryStyle: artifact.summaryStyle,
    sourceFileName: schedule.sourceFileName || payload.sourceFileName || "",
    rowCount: artifact.rowCount,
    filteredRowCount: artifact.filteredRowCount,
    insightCount: artifact.insights.length,
    insights: artifact.insights,
    insightEngine: artifact.insightEngine,
    aiError: artifact.aiError,
    branding: payload.branding || null,
    filters: payload.filters || null,
    filterStats: artifact.filterStats,
    qualityReport: artifact.qualityReport || null,
    scheduleId: schedule.id,
    filename: artifact.filename,
    pdfBase64: artifact.pdfBuffer.toString("base64"),
    autoPublish: true,
    actorUserId: schedule.userId,
    actorEmail: schedule.userEmail,
  });

  const deliveryResult = await dispatchReportDeliveries({
    userId: schedule.userId,
    organizationId: schedule.organizationId || "",
    report,
    deliveryConfig: schedule.deliveryConfig || {},
  });

  markScheduleRunResult({
    scheduleId: schedule.id,
    error: "",
  });

  return {
    scheduleId: schedule.id,
    status: "success",
    reportId: report.id,
    sourceFileName: schedule.sourceFileName || "",
    deliveryResult,
  };
}

async function processDueSchedules(options = {}) {
  const workerId = options.workerId || "api-worker";
  const nowIso = new Date().toISOString();
  const queued = enqueueDueScheduleJobs({
    userId: options.userId || "",
    organizationId: options.organizationId || "",
    nowIso,
  });
  const results = [];

  updateWorkerHeartbeat({
    workerId,
    pid: process.pid,
    status: "running",
    processed: 0,
    queued,
    note: "Cycle started",
  });

  while (true) {
    const job = claimNextJob(workerId);
    if (!job) break;

    try {
      const store = readStore();
      const schedule = store.schedules.find((entry) => entry.id === job.scheduleId);
      if (!schedule) {
        throw new Error("Schedule no longer exists.");
      }
      const result = await runSingleSchedule(schedule);
      completeJob(job.id, result);
      results.push(result);
    } catch (error) {
      failJob(job.id, error.message || "Schedule job failed.");
      markScheduleRunResult({
        scheduleId: job.scheduleId,
        error: error.message || "Schedule job failed.",
      });
      results.push({
        scheduleId: job.scheduleId,
        status: "failed",
        error: error.message || "Schedule job failed.",
      });
    }
  }

  const workerStatus = getWorkerStatus();
  updateWorkerHeartbeat({
    workerId,
    pid: process.pid,
    status: "idle",
    processed: results.length,
    queued: workerStatus.pendingJobs,
    note: "Cycle complete",
  });

  return {
    dueSchedules: listDueSchedules({
      userId: options.userId || "",
      organizationId: options.organizationId || "",
      nowIso,
    }).length,
    queued,
    ran: results.length,
    results,
  };
}

module.exports = {
  processDueSchedules,
};
