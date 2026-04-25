import { motion } from "framer-motion";

export default function TopbarKpis({
  enterpriseContext,
  workerStatus,
  vertexHealthQuery,
  onRunDueJobs,
  onTriggerWorker,
  onSignOut,
  currentStep,
  historyCount,
  excelSnapshotCount,
  activeScheduleCount,
  queuedJobs,
}) {
  return (
    <>
      <motion.header
        className="dashboardHero surface crmTopbar"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.33 }}
      >
        <div className="heroMain">
          <p className="kicker">GridPilot Workspace</p>
          <h1>Excel Summary Studio</h1>
          <p className="mutedText">
            {enterpriseContext.organizationName || "Workspace"} | Role: <strong>{enterpriseContext.role}</strong> |
            Background worker: <strong>{workerStatus.heartbeat?.status || "unknown"}</strong>
          </p>
        </div>

        <div className="heroMeta">
          <span className={`healthBadge ${vertexHealthQuery.data?.ok ? "good" : "warning"}`}>
            AI engine: {vertexHealthQuery.isLoading ? "Checking..." : vertexHealthQuery.data?.status || "Unknown"}
          </span>
          <button className="secondaryButton" onClick={onRunDueJobs}>
            Run Due Jobs
          </button>
          <button className="secondaryButton" onClick={onTriggerWorker}>
            Trigger Worker
          </button>
          <button className="secondaryButton" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </motion.header>

      <motion.section
        id="crm-overview"
        className="kpiGrid"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.06 }}
      >
        <article className="kpiCard">
          <span>Workflow stage</span>
          <strong>{currentStep}/3</strong>
        </article>
        <article className="kpiCard">
          <span>History reports</span>
          <strong>{historyCount}</strong>
        </article>
        <article className="kpiCard">
          <span>Excel snapshots</span>
          <strong>{excelSnapshotCount}</strong>
        </article>
        <article className="kpiCard">
          <span>Active schedules</span>
          <strong>{activeScheduleCount}</strong>
        </article>
        <article className="kpiCard">
          <span>Queued jobs</span>
          <strong>{queuedJobs}</strong>
        </article>
      </motion.section>
    </>
  );
}

