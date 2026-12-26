import type { WireLogRecord } from "../log/wire.ts"
import type { ReadRun } from "../runtime/handler/reads.ts"
import type { ReadonlySpan } from "../server/telemetry/trace.ts"
import type { TaskRunRecord } from "../server/task.ts"
import type { HookCount } from "./hook-stats.ts"
import type { StopMessage } from "./stop.ts"

export interface WorkerRequest {
  id: number
  url: string
  method: string
  headers: [string, string][]
  body: ArrayBuffer | null
  clientTags: string
  /** The client's socket address, as the bun preset passes it. */
  address?: string
  /** The runner's build warnings, shown by the overlay of an error page. */
  build?: string[]
}

export interface WorkerResponse {
  id: number
  status: number
  headers: [string, string][]
  /** `null` for no body; `undefined` when the body follows as one `{ id, chunk }` or `{ id, end }` per `{ pullResponse: id }` of the runner. */
  body?: ArrayBuffer | null
  /** Set when a WebSocket route asked to upgrade: the runner upgrades with these headers and relays the socket. */
  upgrade?: { socket: number; headers: [string, string][] }
  /** The render's error, mapped as the overlay maps it, for the dev MCP endpoint's `get_errors`. */
  error?: { message: string; file?: string; line?: number; column?: number; frame?: string }
}

/** Worker → runner: the next bytes of a body that follows its answer, sent for one `{ pullResponse }`. */
export interface ResponseChunk {
  id: number
  chunk: Uint8Array
}

/** Worker → runner: the body that followed its answer ended; `failed` when reading it threw. */
export interface ResponseEnd {
  id: number
  end: true
  failed?: string
}

/** Runner → worker: the client of a request went away; the worker aborts a pending one and cancels a body that follows its answer. */
export interface CancelResponse {
  cancelResponse: number
}

/** Runner → worker: the client of a body that follows its answer wants more; the worker reads it once. */
export interface PullResponse {
  pullResponse: number
}

/** Runner → worker: what happens on a relayed WebSocket. */
export type SocketEvent =
  | { socket: number; event: "open" }
  | { socket: number; event: "message"; data: string | Uint8Array }
  | { socket: number; event: "close"; code: number; reason: string }

/** Worker → runner: what the route does with a relayed WebSocket. */
export type SocketCommand =
  | { socket: number; command: "send"; data: string | ArrayBuffer | Uint8Array }
  | { socket: number; command: "close"; code?: number; reason?: string }

/** The SSR process could not load the server bundle. */
export interface WorkerFailure {
  failed: { message: string; stack?: string }
}

/** Worker → runner: one record of the server logger, printed and kept by the runner. */
export interface LogMessage {
  log: WireLogRecord
}

/** Worker → runner: the schedules of a retired generation are stopped. */
export interface RetiredMessage {
  retired: true
}

/** Worker → runner: `tasks.runOnStart` settled; until then a retired generation is not idle. */
export interface StartedMessage {
  startDone: true
}

/** Worker → runner: in-process `enqueue` runs are pending (`true`) or all settled (`false`); while pending a retired generation is not idle. */
export interface EnqueuedMessage {
  enqueued: boolean
}

/** Worker → runner: declared bindings the dev proxy left out; the runner logs them once per `hamur dev`. */
export interface AbsentBindingsMessage {
  absentBindings: string[]
}

/** Worker → runner: the resolved runtime config of this generation, public and private, as JSON values. */
export type RuntimeConfigMessage = { runtimeConfig: Record<string, unknown> } | { runtimeConfigError: string }

/** What the SSR process knows of its server routes that the build cannot read: the server middleware names and each handler's `schema.body` as JSON Schema, keyed `<METHOD> <path>` (`*` for a method-less route). */
export interface DevServerRoutes {
  middleware: string[]
  bodySchemas: Record<string, Record<string, unknown>>
}

/** Worker → runner: the answer to `{ serverRoutes: true }`. */
export interface ServerRoutesMessage {
  serverRoutes: DevServerRoutes
}

/** Worker → runner: a push for the devtools sockets only, such as `devtools:storage`; posted only by code of the dev SSR process. */
export interface DevtoolsMessage {
  devtools: { event: string; data: unknown }
}

/** Worker → runner: server spans that ended, kept in the runner's ring for the devtools Timeline. */
export interface SpansMessage {
  spans: ReadonlySpan[]
}

/** Worker → runner: the answer to `{ hooks: true }`, each server hook's calls and total time. */
export interface HooksMessage {
  hooks: HookCount[]
}

/** Worker → runner: task runs that changed status, the latest record per id, at most every 100 ms; the runner accepts it from every live generation. */
export interface TaskRunsMessage {
  taskRuns: TaskRunRecord[]
}

/** Worker → runner: the answer to `{ cancelTaskRun }`; `cancelled` is false when the run had started or was not pending here. */
export interface TaskRunCancelledMessage {
  taskRunCancelled: { id: string; cancelled: boolean }
}

/** The request header of a `compile_route` render: its id, which sets its reads and errors apart from another render of the path. */
export const COMPILE_HEADER = "x-hamur-compile"

/** Worker → runner: a read of a page ended in the `compile_route` render `compile`; it comes before the end of the answer's body. */
export interface ReadMessage {
  read: ReadRun
  compile: string
}

export type WorkerMessage =
  | TaskRunsMessage
  | TaskRunCancelledMessage
  | { ready: true }
  | SpansMessage
  | ReadMessage
  | HooksMessage
  | DevtoolsMessage
  | RuntimeConfigMessage
  | ServerRoutesMessage
  | AbsentBindingsMessage
  | WorkerFailure
  | LogMessage
  | WorkerResponse
  | ResponseChunk
  | ResponseEnd
  | SocketCommand
  | RetiredMessage
  | StartedMessage
  | EnqueuedMessage

/** Runner → worker: a newer generation serves; this one stops its schedules and answers `{ retired: true }`. */
export interface RetireMessage {
  retire: true
}

/** Runner → worker: this generation serves, and the one before stopped its schedules; it starts its own. `start` on a runner's first generation: it runs `tasks.runOnStart`. */
export interface ServeMessage {
  serve: true
  start?: true
}

/** Runner → worker: send the resolved runtime config back as `{ runtimeConfig }`. */
export interface RuntimeConfigRequest {
  runtimeConfig: true
}

/** Runner → worker: send the server routes' middleware names and body schemas back as `{ serverRoutes }`. */
export interface ServerRoutesRequest {
  serverRoutes: true
}

/** Runner → worker: send the server hooks' counts back as `{ hooks }`. */
export interface HooksRequest {
  hooks: true
}

/** Runner → worker: drop the pending in-process `enqueue` run `cancelTaskRun` names and answer `{ taskRunCancelled }`. */
export interface CancelTaskRunRequest {
  cancelTaskRun: string
}

export type RunnerMessage =
  | CancelResponse
  | PullResponse
  | CancelTaskRunRequest
  | HooksRequest
  | RuntimeConfigRequest
  | ServerRoutesRequest
  | WorkerRequest
  | SocketEvent
  | RetireMessage
  | ServeMessage
  | StopMessage

/** Runner → each new generation: the `runtimeConfig.public` edits of the devtools Config tab, as JSON `[path, value][]` in the generation's outdir. */
export const PUBLIC_PATCH_FILE = "public-patches.json"

export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"])

/** The first own key of `UNSAFE_KEYS` anywhere in `value`, a JSON value. */
export function unsafeKey(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null) return undefined
  for (const key of Object.keys(value)) if (UNSAFE_KEYS.has(key)) return key
  for (const item of Object.values(value)) {
    const found = unsafeKey(item)
    if (found !== undefined) return found
  }
  return undefined
}

/** Sets each `[path, value]` of `patches` (`path` below `public`, in edit order) on every distinct `public` object given. */
export function applyPublicPatches(
  targets: ReadonlyArray<Record<string, unknown> | undefined>,
  patches: ReadonlyArray<readonly [readonly string[], unknown]>,
): void {
  for (const target of new Set(targets)) {
    if (!target) continue
    for (const [path, value] of patches) {
      if (!path.length || path.some((key) => UNSAFE_KEYS.has(key))) continue
      let node = target
      for (const key of path.slice(0, -1)) {
        const next = Object.hasOwn(node, key) ? node[key] : undefined
        node = typeof next === "object" && next !== null ? (next as Record<string, unknown>) : (node[key] = {})
      }
      node[path.at(-1)!] = value
    }
  }
}
