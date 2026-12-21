import { ConfigError } from "../config/errors.ts"
import { usesFromJson } from "../kit/module.ts"
import { buildLogger, setBuildDefaultSink, setBuildLogLevel } from "../log/index.ts"
import { devPlan } from "./plan.ts"
import {
  RUNNER_ENV,
  startFailure,
  tellSupervisor,
  type RunnerOptions,
  type SupervisorAnswer,
} from "./runner-protocol.ts"

process.on("disconnect", () =>
  process.listenerCount("SIGTERM") ? process.emit("SIGTERM", "SIGTERM") : process.exit(0),
)
const answered = new Promise<SupervisorAnswer>((done) =>
  process.once("message", (answer) => done(answer as SupervisorAnswer)),
)
const options = JSON.parse(process.env[RUNNER_ENV] ?? "{}") as RunnerOptions

// A plan writes no line: the run reads the config again and prints its warnings then, once.
setBuildDefaultSink(() => ({ write() {} }))
const { level } = buildLogger()
try {
  if (options.overrides?.use) options.overrides.use = await usesFromJson(options.overrides.use)
  await tellSupervisor({ plan: await devPlan(options) })
} catch (error) {
  // The supervisor prints it and ends this process, which exits by itself only when the channel closes.
  await tellSupervisor({ failed: startFailure(error) })
}
await answered
setBuildLogLevel(level)
setBuildDefaultSink(undefined)

try {
  const { runDev } = await import("./runner.ts")
  await runDev(options)
} catch (error) {
  await tellSupervisor({ failed: startFailure(error) })
  if (!(error instanceof ConfigError) || options.debug) throw error
  buildLogger("hamur").error(error.message)
  process.exit(1)
}
