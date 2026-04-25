/* eslint-disable no-console */
const { getWorkerStatus, updateWorkerHeartbeat } = require("../lib/data-store");
const { processDueSchedules } = require("../lib/scheduler-engine");

const WORKER_ID = `bg-worker-${process.pid}`;
const INTERVAL_MS = 30000;

let stopping = false;
let totalProcessed = 0;

async function cycle() {
  if (stopping) return;
  try {
    const result = await processDueSchedules({ workerId: WORKER_ID });
    totalProcessed += result.ran;
    updateWorkerHeartbeat({
      workerId: WORKER_ID,
      pid: process.pid,
      status: "running",
      processed: totalProcessed,
      queued: getWorkerStatus().pendingJobs,
      note: `Cycle ran ${result.ran} jobs`,
    });
  } catch (error) {
    updateWorkerHeartbeat({
      workerId: WORKER_ID,
      pid: process.pid,
      status: "error",
      processed: totalProcessed,
      queued: getWorkerStatus().pendingJobs,
      note: error.message || "Cycle error",
    });
  }
}

function stop() {
  stopping = true;
  updateWorkerHeartbeat({
    workerId: WORKER_ID,
    pid: process.pid,
    status: "stopped",
    processed: totalProcessed,
    queued: getWorkerStatus().pendingJobs,
    note: "Worker stopped",
  });
  setTimeout(() => process.exit(0), 150);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

updateWorkerHeartbeat({
  workerId: WORKER_ID,
  pid: process.pid,
  status: "starting",
  processed: 0,
  queued: getWorkerStatus().pendingJobs,
  note: "Worker booting",
});

cycle();
setInterval(cycle, INTERVAL_MS);

console.log(`[worker] started ${WORKER_ID}`);
