import { existsSync, readFileSync } from "node:fs"
import { copyFile, cp, mkdir, open, rm, symlink } from "node:fs/promises"
import { dirname, join, sep } from "node:path"
import { pathToFileURL } from "node:url"
import {
  collectCacheTags,
  collectChecks,
  collectErrors,
  collectIslandKeys,
  collectPrerenderRoutes,
  collectServerIslands,
  collectShell,
  collectStaticReads,
  createSharedData,
  hasNonce,
  isMiddlewareRedirect,
  loadPrerenderServer,
  markEntries,
  markErrorPage,
  markFullPayload,
  markFullRender,
  markNotFound,
  markPrerender,
  markRedirectPage,
  markSharedData,
  settlePrerenderRuns,
  takeFunctionCalls,
  takePrerenderApp,
  type EntriesAsk,
  type PrerenderApp,
  type RedirectPageProps,
  type ShellBuild,
} from "../shared/prerender.ts"
import { consoleIsOnStderr } from "../log/index.ts"
import { stringify } from "../shared/serialize.ts"
import { realPath, WASM_DIR } from "./paths.ts"

const ORIGIN = "http://localhost"

/** One request of the prerender as plain data, so the main thread can send it to a worker; each flag is a mark or a collected list the answering thread sets. */
export interface PrerenderAsk {
  /** Below `app.baseURL`, with its query. */
  path: string
  accept: string
  headers?: Record<string, string>
  /** Reads the body whatever the status; else only a 2xx body is read. */
  anyStatus?: boolean
  paramsId?: string
  fullRender?: boolean
  fullPayload?: boolean
  notFound?: boolean
  errorPage?: number
  redirectPage?: RedirectPageProps
  entries?: EntriesAsk
  /** Where the body of an answer that is no text is written as it comes, so no file is held whole. */
  bodyDir?: string
  routes?: boolean
  islands?: boolean
  shell?: boolean
  /** With `shell`: `ShellBuild.settlesReads`. */
  settlesReads?: boolean
  staticReads?: boolean
  cacheTags?: boolean
  errors?: boolean
}

export interface PrerenderAnswer {
  status: number
  headers: [string, string][]
  /** The text of a text, JSON, XML or JavaScript answer, the bytes of any other; empty when the body was not read. */
  body: string | Uint8Array
  /** The file in `bodyDir` that holds the body, then empty here. */
  file?: string
  middlewareRedirect: boolean
  nonce: boolean
  routes: string[]
  islands: string[]
  /** The chunk keys of the islands a fully hydrated page rendered, sorted. */
  islandKeys: string[]
  shell?: ShellBuild
  staticReads: string[]
  cacheTags: string[]
  /** The handlers with `authorize` the answer called, with `shell` those its reads called, each as `<file>#<export>`. */
  checks: string[]
  /** The errors the render reported, each as its stack. */
  errors: string[]
}

/** A server function call a page render made, its input as `stringify` text, or why that text could not be made. */
export interface RecordedCall {
  path: string
  input?: string
  error?: string
}

export interface PrerenderServer {
  ask(ask: PrerenderAsk): Promise<PrerenderAnswer>
  /** The calls recorded since the last take, by function id. */
  takeFunctionCalls(): Promise<Map<string, RecordedCall[]>>
  /** Resolves once every `enqueue` run of the server settled. */
  settle(): Promise<void>
  close(): void | Promise<void>
}

export interface ServerEntry {
  /** `.output/server/index.mjs`. */
  entry: string
  /** `app.baseURL` without its trailing slash. */
  base: string
  sharedData: boolean
}

export type PrerenderFetch = (request: Request) => Promise<Response>

export const isTextual = (type: string) =>
  type === "" || /^text\/|^application\/(?:[\w.-]+\+)?(?:json|xml|javascript)\b|\+(?:json|xml)\b/i.test(type)

export const answerText = (answer: PrerenderAnswer): string =>
  typeof answer.body === "string" ? answer.body : new TextDecoder().decode(answer.body)

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const compiledDirs = new Set<string>()

/** A server for Workers imports its `.wasm` files as `WebAssembly.Module`s; Bun's own import of one gives its path. */
function compileWasmImports(entry: string): void {
  const dir = join(dirname(entry), WASM_DIR)
  if (compiledDirs.has(dir) || !existsSync(dir)) return
  compiledDirs.add(dir)
  // Bun may name the file by the link it was imported through (`/tmp` on macOS) or by its real path.
  const roots = [...new Set([dir, realPath(dir)])].map((root) => RegExp.escape(root + sep))
  Bun.plugin({
    name: "hamur-prerender-wasm",
    setup(build) {
      build.onLoad({ filter: new RegExp(`^(?:${roots.join("|")}).+\\.wasm$`) }, async ({ path }) => ({
        loader: "object",
        exports: { default: await WebAssembly.compile(await Bun.file(path).arrayBuffer()) },
      }))
    },
  })
}

const WORKERS_MODULES: Record<string, string> = {
  workers: [
    "export class RpcTarget {}",
    "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }",
    "export class WorkerEntrypoint { constructor(ctx, env) { this.ctx = ctx; this.env = env } }",
    "export class WorkflowEntrypoint { constructor(ctx, env) { this.ctx = ctx; this.env = env } }",
  ].join("\n"),
  email: "export class EmailMessage { constructor(from, to, raw) { this.from = from; this.to = to; this.raw = raw } }",
  sockets: 'export function connect() { throw new Error("cloudflare:sockets is only available on Workers") }',
}

const STATIC_WORKERS_IMPORT = /(\bfrom\s*|\bimport\s*)(["'])cloudflare:(workers|email|sockets)\2/g

const standIn = (name: string) => JSON.stringify(`data:text/javascript;base64,${btoa(WORKERS_MODULES[name]!)}`)

const stubbedDirs = new Set<string>()

/**
 * A worker bundle imports classes of `cloudflare:workers` (`DurableObject` for its socket class, an app's own Durable Object
 * classes), which only workerd has. Each static import of such a module in the built files gets stand-ins; an `import()` of it
 * stays unresolved, as the code that reads `env` or opens a socket at run time expects when it is not on Workers.
 */
function stubWorkersModules(entry: string): void {
  const dir = dirname(entry)
  if (stubbedDirs.has(dir) || !readFileSync(entry, "utf8").includes("cloudflare:")) return
  stubbedDirs.add(dir)
  const roots = [...new Set([dir, realPath(dir)])].map((root) => RegExp.escape(root + sep))
  Bun.plugin({
    name: "hamur-prerender-workers-modules",
    setup(build) {
      build.onLoad({ filter: new RegExp(`^(?:${roots.join("|")}).+\\.m?js$`) }, async ({ path }) => {
        const source = await Bun.file(path).text()
        return {
          contents: source.replace(STATIC_WORKERS_IMPORT, (_, head: string, __, name: string) => head + standIn(name)),
          loader: "js",
        }
      })
    },
  })
}

let appLoads: Promise<unknown> = Promise.resolve()

/** Imports `file`, a built server entry, and gives its app handler, whatever the entry exports for its platform; one import at a time, since the entries of a process share the registry. */
function importApp(file: string): Promise<PrerenderApp> {
  const loaded = appLoads.then(async () => {
    await loadPrerenderServer(() => import(pathToFileURL(file).href))
    const app = takePrerenderApp()
    if (!app) throw new Error(`${file} handed no app handler to the prerender`)
    return app
  })
  appLoads = loaded.catch(() => {})
  return loaded
}

/** Imports the built server the way the in-process prerender always has: untraced, with a fresh module, and one shared-data map. */
export function loadServer(entry: ServerEntry): Promise<PrerenderFetch> {
  return withEntryCopy(entry, loadServerCopy)
}

async function withEntryCopy<T>(entry: ServerEntry, load: (copy: ServerEntry) => Promise<T>): Promise<T> {
  // Bun keys a file module by its path alone, so a query would not keep `index.mjs` free for a later import of the trimmed build.
  const copy = join(dirname(entry.entry), `index.prerender-${crypto.randomUUID()}.mjs`)
  await copyFile(entry.entry, copy)
  try {
    return await load({ ...entry, entry: copy })
  } finally {
    await rm(copy, { force: true })
  }
}

export async function loadServerCopy({ entry, sharedData }: ServerEntry): Promise<PrerenderFetch> {
  compileWasmImports(entry)
  stubWorkersModules(entry)
  const app = await importApp(entry)
  const shared = createSharedData()
  return sharedData ? (request) => app.fetch(markSharedData(request, shared)) : (request) => app.fetch(request)
}

/** Writes `body` to a file of its own in `dir`, a chunk at a time, each on disk before the next is read. */
async function writeBody(dir: string, body: ReadableStream<Uint8Array>): Promise<string> {
  await mkdir(dir, { recursive: true })
  const path = join(dir, crypto.randomUUID())
  const file = await open(path, "w")
  try {
    for await (const chunk of body) {
      const bytes = Buffer.from(chunk)
      for (let at = 0; at < bytes.length;) at += (await file.write(bytes, at)).bytesWritten
    }
  } finally {
    await file.close()
  }
  return path
}

/** The one answering step, run in process with one worker and inside each worker with several. */
export async function answer(fetch: PrerenderFetch, base: string, ask: PrerenderAsk): Promise<PrerenderAnswer> {
  const request = markPrerender(
    new Request(`${ORIGIN}${base}${ask.path}`, { headers: { accept: ask.accept, ...ask.headers } }),
    ask.paramsId,
  )
  if (ask.fullRender) markFullRender(request)
  if (ask.fullPayload) markFullPayload(request)
  if (ask.notFound) markNotFound(request)
  if (ask.errorPage !== undefined) markErrorPage(request, ask.errorPage)
  if (ask.redirectPage) markRedirectPage(request, ask.redirectPage)
  if (ask.entries) markEntries(request, ask.entries)
  const shell = ask.shell ? collectShell(request, ask.settlesReads) : undefined
  const staticReads = ask.staticReads ? collectStaticReads(request) : []
  const cacheTags = ask.cacheTags ? collectCacheTags(request) : []
  const checks = collectChecks(request, ask.shell)
  const errors = ask.errors ? collectErrors(request) : []
  const routes = ask.routes ? collectPrerenderRoutes(request) : []
  const islands = ask.islands ? collectServerIslands(request) : []
  const islandKeys = collectIslandKeys(request)
  const response = await fetch(request)
  const nonce = hasNonce(response)
  const refused = islands.length > 0 || staticReads.length > 0 || shell?.refused !== undefined
  let body: string | Uint8Array = ""
  let file: string | undefined
  if (!refused && (ask.anyStatus || response.ok)) {
    if (isTextual(response.headers.get("content-type") ?? "")) body = await response.text()
    else if (ask.bodyDir !== undefined && response.body) file = await writeBody(ask.bodyDir, response.body)
    else body = new Uint8Array(await response.arrayBuffer())
  } else await response.body?.cancel()
  return {
    status: response.status,
    headers: [...response.headers],
    body,
    ...(file === undefined ? {} : { file }),
    middlewareRedirect: isMiddlewareRedirect(response),
    nonce,
    routes: [...routes],
    islands: [...islands],
    islandKeys: [...islandKeys].sort(),
    ...(shell ? { shell: { ...shell } } : {}),
    staticReads: [...staticReads],
    cacheTags: [...cacheTags],
    checks: [...checks],
    errors: [...errors],
  }
}

/** The calls `takeFunctionCalls` holds, with each input as the text a GET endpoint reads. */
export function recordedCalls(): Map<string, RecordedCall[]> {
  const taken = new Map<string, RecordedCall[]>()
  for (const [id, calls] of takeFunctionCalls()) {
    taken.set(
      id,
      calls.map(({ input, path }) => {
        try {
          return { path, input: stringify(input, "input") }
        } catch (error) {
          return { path, error: messageOf(error) }
        }
      }),
    )
  }
  return taken
}

/**
 * A server with `build.serverBundles` runs from a copy of its folder: Bun keeps a module by its path, and a later build (the
 * `trim` phase) writes each `<id>/index.mjs` where this one has it, which a later import in this process would not see.
 */
async function branchedCopy(entry: string): Promise<string | undefined> {
  const dir = dirname(entry)
  if (!existsSync(join(dir, "bundles.json"))) return undefined
  const copy = `${dir}-prerender-${crypto.randomUUID()}`
  const packages = join(dir, "node_modules")
  await cp(dir, copy, { recursive: true, filter: (source) => source !== packages })
  if (existsSync(packages)) await symlink(packages, join(copy, "node_modules"), "junction")
  return copy
}

/** `prerender.workers: 1`: the built server in this process. */
export async function inProcessServer(entry: ServerEntry): Promise<PrerenderServer> {
  const copy = await branchedCopy(entry.entry)
  const remove = async () => {
    if (copy) await rm(copy, { recursive: true, force: true })
  }
  let fetch: PrerenderFetch
  try {
    fetch = await loadServer(copy ? { ...entry, entry: join(copy, "index.mjs") } : entry)
  } catch (error) {
    await remove()
    throw error
  }
  return {
    ask: (ask) => answer(fetch, entry.base, ask),
    takeFunctionCalls: async () => recordedCalls(),
    settle: settlePrerenderRuns,
    close: remove,
  }
}

/** What the main thread asks a prerender worker to do. */
export type WorkerCommand =
  | { type: "start"; entry: ServerEntry; flag: string; consoleToStderr: boolean }
  | { type: "ask"; ask: PrerenderAsk }
  | { type: "calls" }
  | { type: "settle" }

/** A command with the `id` its reply carries. */
export type WorkerMessage = WorkerCommand & { id: number }

/** A worker's reply: `value` for the message `id`, or the error it threw. */
export type WorkerReply = { id: number; value?: unknown; error?: { name: string; message: string } }

/** A worker that stopped while the build still needed it; the build fails with it, whatever `prerender.failOnError` says. */
export class PrerenderWorkerExit extends Error {}

interface Pending {
  path?: string
  resolve(value: unknown): void
  reject(error: Error): void
}

interface Slot {
  index: number
  worker: Worker
  held: Map<number, Pending>
  asks: number
}

const WORKER_URL = new URL("./prerender-worker.ts", import.meta.url).href

/** `workers` Bun workers, each importing the built server; the main thread keeps the one queue and hands each worker at most `concurrency` asks at a time. */
export async function workerPool(
  entry: ServerEntry,
  { workers, concurrency, flag }: { workers: number; concurrency: number; flag: string },
): Promise<PrerenderServer> {
  let next = 0
  let failure: Error | undefined
  let closing = false
  const waiting: { ask: PrerenderAsk; resolve(value: unknown): void; reject(error: Error): void }[] = []
  const slots: Slot[] = []

  const close = () => {
    closing = true
    for (const slot of slots) slot.worker.terminate()
  }

  const fail = (error: Error) => {
    if (failure) return
    failure = error
    close()
    for (const slot of slots) {
      for (const pending of slot.held.values()) pending.reject(error)
      slot.held.clear()
    }
    for (const queued of waiting.splice(0)) queued.reject(error)
  }

  const stopped = (slot: Slot, how: string, detail = "") => {
    const held = [...new Set([...slot.held.values()].flatMap(({ path }) => (path === undefined ? [] : [path])))].sort()
    return new PrerenderWorkerExit(
      `Prerender worker ${slot.index + 1} ${how}${held.length ? ` while rendering ${held.join(", ")}` : ""}${detail}`,
    )
  }

  const send = (slot: Slot, message: WorkerCommand, path?: string) =>
    new Promise<unknown>((resolve, reject) => {
      if (failure) return reject(failure)
      const id = next++
      slot.held.set(id, { ...(path === undefined ? {} : { path }), resolve, reject })
      slot.worker.postMessage({ ...message, id } satisfies WorkerMessage)
    })

  const pump = () => {
    while (waiting.length && !failure) {
      const slot = slots.reduce<Slot | undefined>(
        (best, candidate) => (candidate.asks < concurrency && (!best || candidate.asks < best.asks) ? candidate : best),
        undefined,
      )
      if (!slot) return
      const { ask, resolve, reject } = waiting.shift()!
      slot.asks++
      send(slot, { type: "ask", ask }, ask.path).then(resolve, reject)
    }
  }

  const start = async (index: number, message: WorkerCommand) => {
    if (failure) throw failure
    const slot: Slot = { index, worker: new Worker(WORKER_URL), held: new Map(), asks: 0 }
    slot.worker.addEventListener("message", (event: MessageEvent<WorkerReply>) => {
      const { id, value, error } = event.data
      const pending = slot.held.get(id)
      if (!pending) return
      slot.held.delete(id)
      if (pending.path !== undefined) slot.asks--
      if (error) pending.reject(Object.assign(new Error(error.message), { name: error.name }))
      else pending.resolve(value)
      pump()
    })
    slot.worker.addEventListener("error", (event: ErrorEvent) => {
      event.preventDefault()
      fail(stopped(slot, "failed", `: ${event.message}`))
    })
    slot.worker.addEventListener("close", (event) => {
      if (!closing) fail(stopped(slot, `exited with code ${(event as CloseEvent).code}`))
    })
    slots.push(slot)
    await send(slot, message)
  }

  try {
    await withEntryCopy(entry, async (copy) => {
      const message: WorkerCommand = { type: "start", entry: copy, flag, consoleToStderr: consoleIsOnStderr() }
      // Until Bun 1.5.1, concurrent first imports can race on a stale directory listing.
      await start(0, message)
      await Promise.all(Array.from({ length: workers - 1 }, (_, index) => start(index + 1, message)))
    })
    if (failure) throw failure
  } catch (error) {
    close()
    throw error
  }

  return {
    ask: (ask) =>
      new Promise<PrerenderAnswer>((resolve, reject) => {
        if (failure) return reject(failure)
        waiting.push({ ask, resolve: resolve as (value: unknown) => void, reject })
        pump()
      }),
    async takeFunctionCalls() {
      const merged = new Map<string, RecordedCall[]>()
      for (const taken of (await Promise.all(slots.map((slot) => send(slot, { type: "calls" })))) as [
        string,
        RecordedCall[],
      ][][]) {
        for (const [id, calls] of taken) merged.set(id, [...(merged.get(id) ?? []), ...calls])
      }
      return merged
    },
    async settle() {
      await Promise.all(slots.map((slot) => send(slot, { type: "settle" })))
    },
    close,
  }
}
