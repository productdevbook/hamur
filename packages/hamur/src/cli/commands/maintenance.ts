import { createContext } from "../../build/context.ts"
import { loadConfig } from "../../config/load.ts"
import type { ResolvedConfig } from "../../config/types.ts"
import { builtInName } from "../../storage/built-in.ts"
import { downProblem, type MaintenancePayload } from "../../server/maintenance.ts"
import { TASKS_PATH } from "../../server/task-endpoint.ts"
import { CliError, defineCommand, type CommandContext, type OptionValues } from "../types.ts"
import { inProcess, printAnswer } from "./task.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { HAMUR_E0224 } from "../../shared/diagnostics/config/HAMUR_E0224.ts"
import { HAMUR_E0226 } from "../../shared/diagnostics/config/HAMUR_E0226.ts"

const q = JSON.stringify

const MISSING = (command: string) => diagnostic("HAMUR_E0223", { command })

const downOptions = {
  secret: { type: "string" },
  "retry-after": { type: "string" },
  allow: { type: "string", multiple: true },
  message: { type: "string" },
} as const

const sharedOptions = { url: { type: "string" }, mode: { type: "string" } } as const

function payloadOf(values: OptionValues<typeof downOptions>): MaintenancePayload {
  const payload: MaintenancePayload = {}
  if (typeof values.secret === "string") payload.secret = values.secret
  if (typeof values["retry-after"] === "string") {
    const seconds = Number(values["retry-after"])
    payload.retryAfter = /^\d+$/.test(values["retry-after"]) ? seconds : NaN
  }
  const allow = values.allow
  if (allow?.length) payload.allow = allow
  if (typeof values.message === "string") payload.message = values.message
  const problem = downProblem(payload)
  if (problem) throw "secret" in problem ? new CliError(HAMUR_E0224, {}) : new CliError(HAMUR_E0226, problem)
  return payload
}

async function viaURL(config: ResolvedConfig, origin: string, name: string, payload: unknown): Promise<Response> {
  const token = config.tasks.http?.token["~env"]
  if (token === undefined)
    throw new CliError(
      "HAMUR_E0225",
      diagnostic("HAMUR_E0225", {
        command: name === "hamur:down" ? "down" : "up",
        need: "tasks.http in hamur.config.ts; the deployed server serves the task endpoint only with it",
      }),
    )
  const secret = process.env[token]
  if (secret === undefined || secret === "")
    throw new CliError(
      "HAMUR_E0225",
      diagnostic("HAMUR_E0225", {
        command: name === "hamur:down" ? "down" : "up",
        need: `the token: tasks.http.token reads env ${q(token)}, which is not set here`,
      }),
    )
  const base = `${origin.replace(/\/+$/, "")}${config.app.baseURL.replace(/\/+$/, "")}${TASKS_PATH}/${name}`
  return fetch(base, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
    body: JSON.stringify(payload === undefined ? {} : { payload }),
  })
}

async function switchRun(
  name: "down" | "up",
  payload: MaintenancePayload | undefined,
  { root, values, debug, config, out }: CommandContext<typeof sharedOptions>,
): Promise<number> {
  const task = `hamur:${name}`
  const mode = values.mode
  const url = values.url
  if (url !== undefined) {
    const resolved = await loadConfig({ rootDir: root, dev: false, mode, ...config })
    if (!resolved.server.maintenance) throw new CliError("HAMUR_E0223", MISSING(name))
    const answer = await viaURL(resolved, url, task, payload)
    await printAnswer(task, answer, () => {})
  } else {
    const hamur = await createContext({
      rootDir: root,
      dev: false,
      mode,
      debug,
      ...config,
      overrides: { devServer: { tasks: false }, tasks: { runOnStart: [] } },
    })
    try {
      const { maintenance } = hamur.options.server
      if (!maintenance) throw new CliError("HAMUR_E0223", MISSING(name))
      const mount = hamur.options.storage[maintenance.storage]
      if (!mount || builtInName(mount) === "memory")
        throw new CliError(
          "HAMUR_E0227",
          diagnostic("HAMUR_E0227", { command: name, quoted: q(maintenance.storage), storage: maintenance.storage }),
        )
      await printAnswer(task, await inProcess(hamur, task, payload), () => {})
    } finally {
      await hamur.hooks.callHook("close")
    }
  }
  out.line(name === "down" ? "Maintenance mode is on" : "Maintenance mode is off")
  return 0
}

/** Runs the core task `hamur:down` in process with the production config, or through `tasks.http` with `--url`. */
export const down = defineCommand({
  name: "down",
  summary: "Put the app in maintenance mode",
  usage:
    "hamur down [root] [--secret <text>] [--retry-after <seconds>] [--allow <ip or CIDR>]... [--message <text>] [--url <origin>] [--mode <name>]",
  positional: "root",
  loadsConfig: true,
  options: { ...downOptions, ...sharedOptions },
  run: (ctx) => switchRun("down", payloadOf(ctx.values), ctx),
})

/** Runs the core task `hamur:up`. */
export const up = defineCommand({
  name: "up",
  summary: "Take the app out of maintenance mode",
  usage: "hamur up [root] [--url <origin>] [--mode <name>]",
  positional: "root",
  loadsConfig: true,
  options: sharedOptions,
  run: (ctx) => switchRun("up", undefined, ctx),
})
