import { rm } from "node:fs/promises"
import { join } from "node:path"
import { createContext, type HamurContext } from "../../build/context.ts"
import { dbQueue, scheduledTaskTable, taskRootId } from "../../build/tasks.ts"
import { loadConfig, type ConfigFlags } from "../../config/load.ts"
import type { ResolvedConfig } from "../../config/types.ts"
import { createDevAssets } from "../../dev/assets.ts"
import { writeDevBunfig } from "../../dev/bunfig.ts"
import { createSsrWorkers } from "../../dev/ssr.ts"
import { logLine } from "../../log/wire.ts"
import { TASKS_PATH } from "../../server/task-endpoint.ts"
import { jsonHolds } from "../../server/task.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { CliError, type Command } from "../types.ts"
import type { Output } from "../output.ts"

const q = JSON.stringify
const SUBCOMMANDS = ["list", "run", "failed", "retry"]
/** How long a server that accepted the connection on the dev port has to answer the task list; the dev server answers once its build in flight is done. */
const PROBE_MS = 60_000

const notFound = (name: string, names: string[]) =>
  new CliError("HAMUR_E0139", `Task ${q(name)} not found (tasks: ${[...names].sort().join(", ") || "none"})`)

function listLines(hamur: HamurContext): string[] {
  if (!hamur.tasks.length) return ["No tasks"]
  const schedules = new Map<string, string[]>()
  for (const { cron, tasks } of scheduledTaskTable(hamur))
    for (const name of tasks) schedules.set(name, [...(schedules.get(name) ?? []), cron])
  const tasks = [...hamur.tasks].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const width = Math.max(...tasks.map((task) => task.name.length))
  return tasks.map(({ name, description }) => {
    const crons = schedules.get(name)
    return [name.padEnd(width), description, crons && `(${crons.join(", ")})`].filter(Boolean).join("  ").trimEnd()
  })
}

/** What the dev endpoint answered, printed as one line of JSON, or in the serializer's text when JSON cannot hold it. */
export async function printAnswer(
  name: string,
  response: Response,
  write: (line: string) => void,
  record: (value: unknown) => void = () => {},
): Promise<number> {
  const text = await response.text()
  if (!response.ok) {
    let message = text
    try {
      message = (JSON.parse(text) as { message?: string }).message ?? text
    } catch {}
    throw new CliError("HAMUR_E0140", `Task ${q(name)} failed: ${message}`)
  }
  const { result } = parse(text) as { result: unknown }
  if (result !== undefined) {
    const text = jsonHolds(result) ? JSON.stringify(result) : stringify(result, "result")
    record({ result: jsonHolds(result) ? result : text })
    write(text)
  } else record({})
  return 0
}

const runRequest = (url: string, payload: unknown): [string, RequestInit] => [
  url,
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload === undefined ? {} : { payload }),
  },
]

/** A `hamur dev` of this root on the port answers the list with its `x-hamur-root`; anything else runs in process. */
async function viaDevServer(
  config: ResolvedConfig,
  name: string,
  payload: unknown,
  port: string | undefined,
): Promise<Response | undefined> {
  const https = config.devServer.https !== undefined
  const origin = `${https ? "https" : "http"}://localhost:${port ?? process.env.PORT ?? config.devServer.port}`
  const base = `${origin}${config.app.baseURL.replace(/\/+$/, "")}${TASKS_PATH}`
  const tls: BunFetchRequestInit = https ? { tls: { rejectUnauthorized: false } } : {}
  let list: Response
  try {
    list = await fetch(base, { ...tls, signal: AbortSignal.timeout(PROBE_MS) })
  } catch (error) {
    // Nothing listens there (the connection is refused): the task runs in process.
    if (!(error instanceof DOMException && error.name === "TimeoutError")) return undefined
    throw new CliError(
      "HAMUR_E0141",
      `The server on ${origin} did not answer GET ${new URL(base).pathname} within ${PROBE_MS / 1000} s; stop it, or pass --port for the hamur dev of this root`,
    )
  }
  if (!list.ok || list.headers.get("x-hamur-root") !== taskRootId(config.rootDir)) return undefined
  const { tasks } = (await list.json()) as { tasks: Record<string, unknown> }
  if (!Object.hasOwn(tasks, name)) throw notFound(name, Object.keys(tasks))
  const [url, init] = runRequest(`${base}/${name}`, payload)
  return fetch(url, { ...init, ...tls })
}

/** The dev server bundle (or, with `--prod`, the same bundle on the production config) built here and run on Bun in a worker process. */
export async function inProcess(hamur: HamurContext, name: string, payload: unknown): Promise<Response> {
  const names = hamur.tasks.map((task) => task.name)
  if (!names.includes(name)) throw notFound(name, names)
  // One directory per process: two runs at once must not build into, or remove, each other's bundle.
  const dir = join(hamur.options.buildDir, "task", String(process.pid))
  await writeDevBunfig(hamur.options.rootDir, dir)
  const assets = createDevAssets(hamur)
  const ssr = createSsrWorkers(
    hamur,
    dir,
    [assets.plugin],
    (record) => void process.stderr.write(`${logLine(record)}\n`),
    undefined,
    assets.url,
  )
  try {
    if (!(await ssr.rebuild())) await ssr.serving()
    const [url, init] = runRequest(
      `http://localhost${hamur.options.app.baseURL.replace(/\/+$/, "")}${TASKS_PATH}/${name}`,
      payload,
    )
    const answer = (await ssr.fetch(new Request(url, init), ""))!
    // the body streams from the worker process, which `close` below ends
    return answer.body === null ? answer : new Response(await answer.arrayBuffer(), answer)
  } finally {
    await ssr.close()
    await rm(dir, { recursive: true, force: true })
  }
}

type RunQueueCommand = (
  args: { command: "failed" | "retry"; id?: string; out(line: string): void },
  hamur: unknown,
) => Promise<number>

/** `failed` and `retry` read the queue table of the `db` driver through `@hamur/db/cli`, with the production config. */
async function queueCommand(
  command: "failed" | "retry",
  id: string | undefined,
  context: { rootDir: string; mode: string | undefined; debug: boolean; config: ConfigFlags; out: Output },
): Promise<number> {
  const { rootDir, mode, debug, config, out } = context
  const hamur = await createContext({ rootDir, dev: false, mode, debug, ...config })
  try {
    if (!dbQueue(hamur))
      throw new CliError("HAMUR_E0228", `hamur task ${command} needs tasks.queue: { driver: "db" } in hamur.config.ts`)
    let entry: string
    try {
      entry = Bun.resolveSync("@hamur/db/cli", hamur.options.rootDir)
    } catch {
      throw new CliError(
        "HAMUR_E0102",
        `hamur task ${command} needs @hamur/db (bun add @hamur/db, then add it to modules)`,
      )
    }
    const { runQueueCommand } = (await import(entry)) as { runQueueCommand: RunQueueCommand }
    return await runQueueCommand({ command, ...(id === undefined ? {} : { id }), out: out.line }, hamur)
  } finally {
    await hamur.hooks.callHook("close")
  }
}

export const task: Command = {
  name: "task",
  summary: "List the server tasks, or run one and print its result",
  usage:
    "hamur task <list|run <name>|failed|retry <id>> [root] [--payload <json>] [--prod] [--port <n>] [--mode <name>] [--debug]",
  positional: "root",
  positionals: 3,
  subcommands: SUBCOMMANDS,
  rootOf: ([command, ...rest]) => rest[command === "run" || command === "retry" ? 1 : 0],
  loadsConfig: true,
  options: {
    payload: { type: "string" },
    prod: { type: "boolean" },
    port: { type: "string" },
    mode: { type: "string" },
  },
  async run({ positionals, values, debug, config, out }) {
    const [command = "", ...rest] = positionals
    if (!SUBCOMMANDS.includes(command))
      throw new CliError(
        "HAMUR_E0073",
        `Unknown command "hamur task${command ? ` ${command}` : ""}"; use list, run, failed or retry`,
      )
    const name = command === "run" ? rest.shift() : undefined
    if (command === "run" && name === undefined)
      throw new CliError("HAMUR_E0142", "hamur task run needs a task name (hamur task run db:seed)")
    const id = command === "retry" ? rest.shift() : undefined
    if (command === "retry" && id === undefined)
      throw new CliError("HAMUR_E0229", "hamur task retry needs the id of a failed run (hamur task failed lists them)")
    if (rest.length > 1) throw new CliError("HAMUR_E0068", `Unexpected argument: ${rest[1]}`)
    const rootDir = rest[0] ?? "."
    const mode = values.mode as string | undefined
    const prod = values.prod === true

    if (command === "failed" || command === "retry")
      return queueCommand(command, id, { rootDir, mode, debug, config, out })

    if (name === undefined) {
      const hamur = await createContext({ rootDir, dev: true, mode, debug, ...config })
      try {
        for (const line of listLines(hamur)) out.line(line)
        return 0
      } finally {
        await hamur.hooks.callHook("close")
      }
    }

    let payload: unknown
    if (typeof values.payload === "string") {
      try {
        payload = JSON.parse(values.payload)
      } catch (error) {
        throw new CliError("HAMUR_E0143", `--payload is not JSON: ${(error as Error).message}`)
      }
    }
    if (!prod) {
      const answer = await viaDevServer(
        await loadConfig({ rootDir, dev: true, mode, ...config }),
        name,
        payload,
        values.port as string | undefined,
      )
      if (answer) return printAnswer(name, answer, out.line, out.result)
    }
    const hamur = await createContext({
      rootDir,
      dev: !prod,
      mode,
      debug,
      ...config,
      overrides: { devServer: { tasks: false }, tasks: { runOnStart: [] } },
    })
    try {
      return await printAnswer(name, await inProcess(hamur, name, payload), out.line, out.result)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
}
