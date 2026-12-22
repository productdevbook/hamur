import { realpathSync } from "node:fs"
import { isAbsolute, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { pageReads, type PageRead } from "../build/page-reads.ts"
import { doorFiles } from "../build/functions.ts"
import { createRedactor, LOG_LEVELS, REDACTED, type LogLevel } from "../log/index.ts"
import type { ReadRun } from "../runtime/handler/reads.ts"
import type { OverlayInfo } from "../runtime/overlay.ts"
import {
  answerMcpRequest,
  isObject,
  type JsonObject,
  type McpServer,
  type McpServerTool,
  type McpToolValue,
} from "../server/mcp/answer.ts"
import type { RouteRecord } from "../scan/types.ts"
import pkg from "../../package.json" with { type: "json" }
import { jsonOf } from "./json-of.ts"
import type { LogBuffer } from "./logs.ts"
import { serverOverlayInfo } from "./overlay.ts"
import type { DevReads } from "./reads.ts"
import { devRouteTable, matchDevRoute } from "./routes.ts"

export { DEV_MCP_PATH } from "./runner-protocol.ts"

/** `get_errors`: one error the dev server saw, its place relative to the root. */
export interface DevError {
  kind: "build" | "ssr" | "client"
  message: string
  file?: string
  line?: number
  column?: number
  frame?: string
  url?: string
  time: string
}

/** What the SSR process tells of a render that threw. */
export type RenderError = Pick<OverlayInfo, "message" | "file" | "line" | "column" | "frame">

export interface DevErrors {
  /** The last error of each path, 20 paths at most; `undefined` clears the path. */
  ssr(url: string, error: RenderError | undefined): void
  /** The last 20 client reports. */
  client(error: RenderError, url?: string): void
  /** Newest first, the build error included. */
  list(): Promise<DevError[]>
  /** A mark for `since`. */
  mark(): number
  /** The render and client errors recorded after `mark`, then the build error. */
  since(mark: number): Promise<DevError[]>
}

const KEPT = 20
const HEAD_BYTES = 16 * 1024
const LOG_LIMIT = 1000
/** `formatPosition` (config/errors.ts): `file:line:column: message`, then the code frame indented by two spaces. */
const POSITIONED = /^([^\s:][^\n]*?):(\d+):(\d+): (.*)$/m
/** The `; see <url>` a coded error's message ends with. */
const SEE_SUFFIX = /; see https:\/\/\S+$/

const within = (rootDir: string, file: string): string | undefined => {
  const path = relative(rootDir, file)
  return path === "" || path.startsWith("..") || isAbsolute(path) ? undefined : path.split(sep).join("/")
}

const realRoots = new Map<string, string>()

/** `file` relative to the root, also when it names the root's real path (`/private/tmp` for `/tmp` on macOS). */
const posixPath = (rootDir: string, file: string): string => {
  if (!isAbsolute(file)) return file.split("\\").join("/")
  let real = realRoots.get(rootDir)
  if (real === undefined) {
    try {
      real = realpathSync(rootDir)
    } catch {
      real = rootDir
    }
    realRoots.set(rootDir, real)
  }
  return within(rootDir, file) ?? within(real, file) ?? file
}

function placed(rootDir: string, error: RenderError): Pick<DevError, "file" | "line" | "column" | "frame"> {
  return {
    ...(error.file !== undefined ? { file: posixPath(rootDir, error.file) } : {}),
    ...(error.line !== undefined ? { line: error.line } : {}),
    ...(error.column !== undefined ? { column: error.column } : {}),
    ...(error.frame ? { frame: error.frame } : {}),
  }
}

/** A build message names its place as text; any other startup error (a crash while the server boots) has a stack. */
async function buildEntry(rootDir: string, error: Error, time: string): Promise<DevError> {
  const found = POSITIONED.exec(error.message)
  if (found) {
    const rest = error.message
      .slice(found.index + found[0].length)
      .split("\n")
      .slice(1)
    const end = rest.findIndex((line) => !line.startsWith("  "))
    const frame = rest
      .slice(0, end === -1 ? rest.length : end)
      .join("\n")
      .replace(SEE_SUFFIX, "")
    return {
      kind: "build",
      message: error.message,
      file: posixPath(rootDir, found[1]!),
      line: Number(found[2]),
      column: Number(found[3]),
      ...(frame ? { frame } : {}),
      time,
    }
  }
  const info = await serverOverlayInfo(error)
  return { kind: "build", message: error.message, ...placed(rootDir, info), time }
}

export function createDevErrors(rootDir: string, buildError: () => Error | undefined): DevErrors {
  let sequence = 0
  const ssr = new Map<string, DevError & { seq: number }>()
  const client: Array<DevError & { seq: number }> = []
  const firstSeen = new WeakMap<Error, string>()
  const strip = ({ seq: _seq, ...entry }: DevError & { seq: number }): DevError => entry
  const build = async (): Promise<DevError[]> => {
    const error = buildError()
    if (!error) return []
    if (!firstSeen.has(error)) firstSeen.set(error, new Date().toISOString())
    return [await buildEntry(rootDir, error, firstSeen.get(error)!)]
  }
  const byTime = (a: DevError, b: DevError) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0)
  return {
    ssr(url, error) {
      const path = new URL(url, "http://localhost").pathname
      ssr.delete(path)
      if (!error) return
      ssr.set(path, {
        kind: "ssr",
        message: error.message,
        ...placed(rootDir, error),
        url: path,
        time: new Date().toISOString(),
        seq: ++sequence,
      })
      if (ssr.size > KEPT) ssr.delete(ssr.keys().next().value!)
    },
    client(error, url) {
      client.push({
        kind: "client",
        message: error.message,
        ...placed(rootDir, error),
        ...(url !== undefined ? { url } : {}),
        time: new Date().toISOString(),
        seq: ++sequence,
      })
      if (client.length > KEPT) client.shift()
    },
    async list() {
      return [...(await build()), ...[...ssr.values(), ...client].map(strip)].sort(byTime)
    },
    mark: () => sequence,
    async since(mark) {
      const recorded = [...ssr.values(), ...client]
        .filter((entry) => entry.seq > mark)
        .map(strip)
        .sort(byTime)
      return [...recorded, ...(await build())]
    },
  }
}

/** What the dev MCP tools read from the runner. */
export interface DevMcpContext {
  hamur: HamurContext
  logs: LogBuffer
  errors: DevErrors
  reads: DevReads
  /** Renders `GET <path>` through the runner in process; `path` already has `app.baseURL` before it. */
  compile(path: string, headers: Record<string, string>): Promise<Response | null | undefined>
}

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false }
const RESULT = { type: "object" }
const READ_ONLY = { readOnlyHint: true }
const PATH_INPUT = {
  type: "object",
  properties: { path: { type: "string", description: "An app path such as /blog/1, without app.baseURL" } },
  required: ["path"],
  additionalProperties: false,
}

const fail = (lines: string[]): McpToolValue => ({ error: lines.join("\n") })

/** `undefined` for an object input; else the lines of its issues. */
function objectInput(input: unknown): string[] | undefined {
  return input === undefined || isObject(input) ? undefined : ["arguments must be an object"]
}

function unknownKeys(input: JsonObject, known: string[]): string[] {
  return Object.keys(input)
    .filter((key) => !known.includes(key))
    .map((key) => `${key}: unknown argument`)
}

const PATH_BASE = "http://dev.invalid"

function pathIssues(input: JsonObject): string[] {
  const { path } = input
  if (typeof path !== "string") return [path === undefined ? "path: required" : "path: must be a string"]
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path) || path.startsWith("//"))
    return [`path must be a path, not a URL (got ${JSON.stringify(path)})`]
  if (!path.startsWith("/")) return [`path must start with "/" (got ${JSON.stringify(path)})`]
  if (new URL(path, PATH_BASE).origin !== PATH_BASE)
    return [`path must be a path, not a URL (got ${JSON.stringify(path)})`]
  return []
}

/** `get_config`: every key the logger redacts, at any depth, and every value of `runtimeConfig` outside `public` and `app`. */
export function redactedConfig(options: HamurContext["options"]): JsonObject {
  const redactor = createRedactor(options.server?.logRedact ?? [])
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!isObject(value)) return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, redactor.test(key) ? REDACTED : walk(item)]),
    )
  }
  const config = jsonOf(options) as JsonObject
  const runtime = config.runtimeConfig
  if (isObject(runtime))
    config.runtimeConfig = Object.fromEntries(
      Object.entries(runtime).map(([key, item]) => [key, key === "public" || key === "app" ? item : REDACTED]),
    )
  for (const key of ["storage", "devStorage"]) {
    const mounts = config[key]
    if (isObject(mounts))
      config[key] = Object.fromEntries(
        Object.entries(mounts).map(([name, mount]) => [
          name,
          isObject(mount)
            ? {
                ...mount,
                options: isObject(mount.options)
                  ? Object.fromEntries(Object.keys(mount.options).map((option) => [option, REDACTED]))
                  : REDACTED,
              }
            : mount,
        ]),
      )
  }
  const devServer = config.devServer
  if (isObject(devServer) && isObject(devServer.https))
    devServer.https = Object.fromEntries(Object.keys(devServer.https).map((option) => [option, REDACTED]))
  return walk(config) as JsonObject
}

function loaderFiles(routes: RouteRecord[], found = new Map<string, string>()): Map<string, string> {
  for (const route of routes) {
    if (route.loader) found.set(route.name, route.loader)
    loaderFiles(route.children, found)
  }
  return found
}

/** The reads a visit to the page at the end of `names`, the chain the router matched, runs. */
function readsOf(hamur: HamurContext, names: string[]): PageRead[] {
  const records = new Map<string, RouteRecord>()
  const collect = (routes: RouteRecord[]) =>
    routes.forEach((route) => (records.set(route.name, route), collect(route.children)))
  collect(hamur.routes)
  return pageReads(
    hamur,
    names.flatMap((name) => records.get(name) ?? []),
  )
}

async function pageOf(hamur: HamurContext, path: string): Promise<McpToolValue> {
  const match = await matchDevRoute(hamur, path)
  if (!match) return fail([`No page matches ${JSON.stringify(path)}`])
  const { rootDir } = hamur.options
  const leaf = match.chain.at(-1)
  const table = devRouteTable(hamur)
  const page =
    table.pages.find((entry) => entry.name === leaf?.name) ?? table.pages.find((entry) => entry.path === leaf?.path)
  const loaders = loaderFiles(hamur.routes)
  const layout = page?.layout === undefined ? undefined : hamur.layouts.find((entry) => entry.name === page.layout)
  const files = [
    ...match.chain.flatMap((entry) => (loaders.has(entry.name) ? [loaders.get(entry.name)!] : [])),
    ...(layout?.loader ? [layout.loader] : []),
  ]
  return {
    json: {
      path: match.path,
      params: match.params,
      chain: match.chain,
      ...(page?.layout !== undefined ? { layout: page.layout } : {}),
      loaders: files.map((file) => posixPath(rootDir, file)),
      reads: readsOf(
        hamur,
        match.chain.map(({ name }) => name),
      ),
      middleware: page?.middleware ?? [],
      rules: page?.rules ?? {},
    },
  }
}

function handlersOf(hamur: HamurContext): JsonObject[] {
  const { rootDir } = hamur.options
  return doorFiles(hamur).flatMap((found) =>
    found.exports.map((entry) => ({
      name: entry.name,
      label: entry.label,
      file: posixPath(rootDir, found.file),
      id: entry.id,
      method: entry.method,
      ...(entry.verb !== undefined ? { verb: entry.verb } : {}),
      ...(entry.route !== undefined ? { route: entry.route } : {}),
      kind: entry.websocket
        ? "websocket"
        : entry.jsonRpc
          ? "jsonRpc"
          : entry.mcp
            ? "mcp"
            : entry.route !== undefined
              ? "route"
              : "function",
      ...(entry.status !== undefined ? { status: entry.status } : {}),
      ...(entry.batch ? { batch: true } : {}),
      ...(entry.prerender ? { prerender: true } : {}),
      ...(entry.live ? { live: true } : {}),
      ...(entry.middleware !== undefined ? { middleware: entry.middleware } : {}),
    })),
  )
}

function logsOf(logs: LogBuffer, input: JsonObject): McpToolValue {
  const { reqId, level, limit } = input
  const issues = unknownKeys(input, ["reqId", "level", "limit"])
  if (reqId !== undefined && typeof reqId !== "string") issues.push("reqId: must be a string")
  if (level !== undefined && level !== "debug" && level !== "info" && level !== "warn" && level !== "error")
    issues.push(`level: must be "debug", "info", "warn" or "error" (got ${JSON.stringify(level)})`)
  if (limit !== undefined && (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > LOG_LIMIT))
    issues.push(`limit: must be an integer from 1 to ${LOG_LIMIT} (got ${JSON.stringify(limit)})`)
  if (issues.length) return fail(issues)
  const floor = level === undefined ? 0 : LOG_LEVELS[level as LogLevel]
  const records = logs
    .records(typeof reqId === "string" ? { reqId } : {})
    .filter((record) => LOG_LEVELS[record.level] >= floor)
    .slice(-((limit as number | undefined) ?? 100))
    .map((record) => ({
      time: new Date(record.time).toISOString(),
      level: record.level,
      msg: record.msg,
      bindings: record.bindings,
      ...(record.fields ? { fields: record.fields } : {}),
    }))
  return { json: { records } }
}

/** The reads a render ran, in the order the app declares them, each with what the build knows of it. */
async function renderedReads(hamur: HamurContext, path: string, runs: ReadRun[]): Promise<JsonObject[]> {
  if (!runs.length) return []
  const match = await matchDevRoute(hamur, path)
  const declared = [
    ...(match
      ? readsOf(
          hamur,
          match.chain.map(({ name }) => name),
        )
      : []),
    ...devRouteTable(hamur).pages.flatMap((page) => page.reads ?? []),
  ]
  return runs
    .map((run) => {
      const at = declared.findIndex(({ level, name }) => level === run.level && name === run.name)
      return { run, at: at === -1 ? declared.length : at }
    })
    .sort((a, b) => a.at - b.at)
    .map(({ run: { level, name, input, cache, ms }, at }) => {
      const { input: _, ...known }: Partial<PageRead> = declared[at] ?? { level, name }
      return { ...known, ...(input === undefined ? {} : { input }), cache, ms: Math.round(ms * 10) / 10 }
    })
}

async function compiled(context: DevMcpContext, path: string): Promise<McpToolValue> {
  const { baseURL } = context.hamur.options.app
  const mark = context.errors.mark()
  const target = baseURL.replace(/\/+$/, "") + path
  const runs = context.reads.watch(target)
  try {
    return await compiledPage(context, path, target, mark, runs)
  } finally {
    runs()
  }
}

async function compiledPage(
  context: DevMcpContext,
  path: string,
  target: string,
  mark: number,
  runs: () => ReadRun[],
): Promise<McpToolValue> {
  const started = performance.now()
  const response = await context.compile(target, { accept: "text/html", "x-hamur-warm": "1" })
  if (!response) return fail([`No answer for ${path}`])
  const ms = Math.round(performance.now() - started)
  const location = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null
  let head: string | undefined
  if (response.headers.get("content-type")?.startsWith("text/html")) {
    const found = /<head[\s>][\s\S]*?<\/head>/i.exec(await response.text())
    if (found)
      head = new TextDecoder().decode(new TextEncoder().encode(found[0]).slice(0, HEAD_BYTES)).replace(/\uFFFD$/, "")
  } else await response.body?.cancel()
  const errors = await context.errors.since(mark)
  const reads = await renderedReads(context.hamur, path, runs())
  return {
    json: {
      path,
      status: response.status,
      ms,
      ...(location !== null ? { location } : {}),
      ...(head !== undefined ? { head } : {}),
      reads,
      errors,
    },
  }
}

/** The seven tools, in the order `tools/list` gives them. */
export function devMcpTools(context: DevMcpContext): Map<string, McpServerTool> {
  const { hamur } = context
  const tool = (
    name: string,
    description: string,
    inputSchema: JsonObject,
    call: (input: JsonObject) => McpToolValue | Promise<McpToolValue>,
    annotations: McpServerTool["annotations"] = READ_ONLY,
  ): McpServerTool => ({
    name,
    description,
    inputSchema,
    outputSchema: RESULT,
    annotations,
    async call(input) {
      const wrong = objectInput(input)
      if (wrong) return fail(wrong)
      const given = (input ?? {}) as JsonObject
      if (inputSchema === NO_INPUT) {
        const extra = unknownKeys(given, [])
        if (extra.length) return fail(extra)
      }
      return call(given)
    },
  })
  const withPath = (call: (path: string) => Promise<McpToolValue>) => (input: JsonObject) => {
    const issues = [...unknownKeys(input, ["path"]), ...pathIssues(input)]
    return issues.length ? fail(issues) : call(input.path as string)
  }
  const tools = [
    tool(
      "get_errors",
      "The current build error, the last server render error of each path and the last client errors, newest first, each with its file and line in the app",
      NO_INPUT,
      async () => ({ json: { errors: await context.errors.list() } }),
    ),
    tool(
      "get_logs",
      "The dev server's last log records, oldest first; reqId keeps one request's records, level drops the records below it",
      {
        type: "object",
        properties: {
          reqId: { type: "string" },
          level: { enum: ["debug", "info", "warn", "error"] },
          limit: { type: "integer", minimum: 1, maximum: LOG_LIMIT, default: 100 },
        },
        additionalProperties: false,
      },
      (input) => logsOf(context.logs, input),
    ),
    tool(
      "get_routes",
      "Every page, server route and route rule of the app, each with its file, as GET /_hamur/routes answers",
      NO_INPUT,
      () => ({ json: devRouteTable(hamur) }),
    ),
    tool(
      "get_page",
      "The page the router matches for a path, without rendering it: its params, the chain of page files, layout, loaders, reads (each with its handler, its input and when it starts), middleware and route rules",
      PATH_INPUT,
      withPath((path) => pageOf(hamur, path)),
    ),
    tool(
      "compile_route",
      "Renders GET <path> on the dev server and answers its status, time, redirect, <head>, the reads that ran (each with its handler, input, start, cache state and time) and the errors the render produced",
      PATH_INPUT,
      withPath((path) => compiled(context, path)),
      { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    ),
    tool(
      "get_config",
      "The resolved config, with secrets and every private runtimeConfig value redacted",
      NO_INPUT,
      () => ({ json: redactedConfig(hamur.options) }),
    ),
    tool(
      "get_handlers",
      "Every handler the build read from server/: its name, file, method, route and kind",
      NO_INPUT,
      () => ({ json: { handlers: handlersOf(hamur) } }),
    ),
  ]
  return new Map(tools.map((entry) => [entry.name, entry]))
}

const INSTRUCTIONS =
  "Tools of the running hamur dev server: get_errors, get_logs, get_routes, get_page, compile_route, get_config and get_handlers."

/** The answer to `POST <baseURL>_hamur/dev/mcp`, after the runner's host check and dev data rule. */
export function devMcpResponse(
  request: Request,
  tools: ReadonlyMap<string, McpServerTool>,
  report: (error: unknown) => void,
): Promise<Response> {
  const server: McpServer = {
    info: { name: "hamur-dev", version: pkg.version },
    instructions: INSTRUCTIONS,
    dev: true,
    tools,
  }
  return answerMcpRequest(server, {
    request,
    body: () => request.text(),
    refuse: (status, headers, message) =>
      new Response(
        message ??
          (status === 405 ? "Method Not Allowed" : status === 415 ? "Unsupported Media Type" : "Not Acceptable"),
        { status, headers: { "content-type": "text/plain; charset=utf-8", ...headers } },
      ),
    report: async (error) => report(error),
  })
}
