import type { WorkerFailure } from "./protocol.ts"
import { onStopMessage } from "./stop.ts"

// Under --inspect an SSR process was seen to end on an empty loop right after start in CI; it lives until the runner disconnects.
const alive = setInterval(() => {}, 1 << 30)
const end = () => {
  clearInterval(alive)
  return process.listenerCount("SIGTERM") ? process.emit("SIGTERM", "SIGTERM") : process.exit(0)
}
process.on("disconnect", end)
onStopMessage(end)
// Ctrl+C reaches every process of the terminal; the runner asks this one to stop, so its close hooks run.
process.on("SIGINT", () => {})

const entry = process.argv[2]!
try {
  await import(entry)
} catch (error) {
  const failed: WorkerFailure["failed"] =
    error instanceof Error ? { message: error.message, stack: error.stack } : { message: String(error) }
  process.send!({ failed } satisfies WorkerFailure)
}
