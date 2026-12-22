import { ConfigError } from "../config/errors.ts"
import { usesFromJson } from "../kit/module.ts"
import {
  buildLogger,
  createConsoleSink,
  setBuildDefaultSink,
  setBuildLogLevel,
  type LogRecord,
  type LogSinkFactory,
} from "../log/index.ts"
import { devPlan, openDevConfig, type DevStart } from "./plan.ts"
import {
  RUNNER_ENV,
  startFailure,
  supervisorSink,
  tellSupervisor,
  type RunnerStart,
  type SupervisorAnswer,
} from "./runner-protocol.ts"
import { onStopMessage, type StopMessage } from "./stop.ts"

// Exits after the config's own listeners of the signal, so what it started ends with it.
const end = () => void setImmediate(() => process.exit(0))
process.on("SIGINT", end)
process.on("SIGTERM", end)
process.on("disconnect", () => process.emit("SIGTERM", "SIGTERM"))
onStopMessage(() => process.emit("SIGTERM", "SIGTERM"))
const answered = new Promise<SupervisorAnswer>((done) =>
  process.on("message", (message: SupervisorAnswer | StopMessage) => {
    if ("go" in message) done(message)
  }),
)
const { files, ...options } = JSON.parse(process.env[RUNNER_ENV]!) as RunnerStart
if (options.debug && !buildLogger().enabled("debug")) setBuildLogLevel("debug")

// A plan writes no line: what reading the config logged is written once the supervisor answers, so a start of two processes prints it once.
const held: LogRecord[] = []
setBuildDefaultSink(() => ({ write: (record) => void held.push(record) }))
const runnerSink: LogSinkFactory = ({ format, defaultSink }) => {
  const own = options.format === "agent" && format !== false ? createConsoleSink(format) : defaultSink
  const sink = options.format === "jsonl" ? supervisorSink : (own ?? { write() {} })
  for (const record of held) sink.write(record)
  return sink
}

let start: DevStart | undefined
try {
  if (options.overrides?.use) options.overrides.use = await usesFromJson(options.overrides.use)
  start = await openDevConfig(options, files)
  await tellSupervisor({ plan: await devPlan(options, start) })
} catch (error) {
  // The supervisor prints it and ends this process, which exits by itself only when the channel closes.
  await tellSupervisor({ failed: startFailure(error) })
}
const { go } = await answered
setBuildDefaultSink(runnerSink)

try {
  const { runDev } = await import("./runner.ts")
  await runDev(
    options,
    { config: start!.config, files: go },
    {
      onSignals() {
        process.off("SIGINT", end)
        process.off("SIGTERM", end)
      },
    },
  )
} catch (error) {
  await tellSupervisor({ failed: startFailure(error) })
  if (!(error instanceof ConfigError) || options.debug) throw error
  buildLogger("hamur").error(error.message)
  process.exit(1)
}
