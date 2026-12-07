import { createContext } from "../../build/context.ts"
import { loadConfig } from "../../config/load.ts"
import type { ResolvedConfig } from "../../config/types.ts"
import { builtInName } from "../../storage/built-in.ts"
import { downProblem, type MaintenancePayload } from "../../server/maintenance.ts"
import { TASKS_PATH } from "../../server/task-endpoint.ts"
import { CliError, type Command, type CommandContext } from "../types.ts"
import { inProcess, printAnswer } from "./task.ts"

const q = JSON.stringify

const MISSING = (command: string) =>
  `hamur ${command} needs server.maintenance in hamur.config.ts; the built server does not read the flag otherwise`

function payloadOf(values: CommandContext["values"]): MaintenancePayload {
  const payload: MaintenancePayload = {}
  if (typeof values.secret === "string") payload.secret = values.secret
  if (typeof values["retry-after"] === "string") {
    const seconds = Number(values["retry-after"])
    payload.retryAfter = /^\d+$/.test(values["retry-after"]) ? seconds : NaN
  }
  const allow = values.allow as unknown as string[] | undefined
  if (allow?.length) payload.allow = allow
  if (typeof values.message === "string") payload.message = values.message
  const problem = downProblem(payload)
  if (problem?.includes("--secret")) throw new CliError("HAMUR_E0224", problem)
  if (problem) throw new CliError("HAMUR_E0226", problem)
  return payload
}

async function viaURL(config: ResolvedConfig, origin: string, name: string, payload: unknown): Promise<Response> {
  const token = config.tasks.http?.token["~env"]
  if (token === undefined)
    throw new CliError(
      "HAMUR_E0225",
      `hamur ${name === "hamur:down" ? "down" : "up"} --url needs tasks.http in hamur.config.ts; the deployed server serves the task endpoint only with it`,
    )
  const secret = process.env[token]
  if (secret === undefined || secret === "")
    throw new CliError(
      "HAMUR_E0225",
      `hamur ${name === "hamur:down" ? "down" : "up"} --url needs the token: tasks.http.token reads env ${q(token)}, which is not set here`,
    )
  const base = `${origin.replace(/\/+$/, "")}${config.app.baseURL.replace(/\/+$/, "")}${TASKS_PATH}/${name}`
  return fetch(base, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
    body: JSON.stringify(payload === undefined ? {} : { payload }),
  })
}

function switchCommand(options: {
  name: "down" | "up"
  summary: string
  usage: string
  flags: Command["options"]
}): Command {
  const { name } = options
  const task = `hamur:${name}`
  return {
    name,
    summary: options.summary,
    usage: options.usage,
    positional: "root",
    loadsConfig: true,
    options: { ...options.flags, url: { type: "string" }, mode: { type: "string" } },
    async run({ root, values, debug, config, out }) {
      const payload = name === "down" ? payloadOf(values) : undefined
      const mode = values.mode as string | undefined
      const url = values.url as string | undefined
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
              `hamur ${name} needs a shared storage mount: storage ${q(maintenance.storage)} is in memory, so the running server would not see the flag; set storage.${maintenance.storage} to a shared driver or pass --url`,
            )
          await printAnswer(task, await inProcess(hamur, task, payload), () => {})
        } finally {
          await hamur.hooks.callHook("close")
        }
      }
      out.line(name === "down" ? "Maintenance mode is on" : "Maintenance mode is off")
      return 0
    },
  }
}

/** Runs the core task `hamur:down` in process with the production config, or through `tasks.http` with `--url`. */
export const down = switchCommand({
  name: "down",
  summary: "Put the app in maintenance mode",
  usage:
    "hamur down [root] [--secret <text>] [--retry-after <seconds>] [--allow <ip or CIDR>]... [--message <text>] [--url <origin>] [--mode <name>]",
  flags: {
    secret: { type: "string" },
    "retry-after": { type: "string" },
    allow: { type: "string", multiple: true },
    message: { type: "string" },
  },
})

/** Runs the core task `hamur:up`. */
export const up = switchCommand({
  name: "up",
  summary: "Take the app out of maintenance mode",
  usage: "hamur up [root] [--url <origin>] [--mode <name>]",
  flags: {},
})
