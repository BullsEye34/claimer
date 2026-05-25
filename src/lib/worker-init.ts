// Starts the BullMQ worker in-process (dev mode).
// In production you'd run this as a separate process.
import { startWorker } from "./queue";

let started = false;

export function ensureWorkerStarted() {
  if (!started && process.env.NODE_ENV !== "test") {
    started = true;
    startWorker();
    console.log("[worker] Claim analysis worker started");
  }
}
