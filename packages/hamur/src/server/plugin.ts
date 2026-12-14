import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2394 } from "../shared/diagnostics/server/HAMUR_E2394.ts"
import type { HamurRuntimeConfig } from "../app/registry.ts"
import type { HamurError } from "../app/error.ts"
import type { Hooks } from "../hooks/index.ts"
import type { Logger, LogSink } from "../log/index.ts"
import type { ClientReport } from "../shared/client-reports.ts"
import type { DocumentHooks } from "../runtime/document.ts"
import type { ErrorContext } from "./error-context.ts"
import type { HamurEvent } from "./event.ts"
import type { MetricExporter } from "./telemetry/metrics.ts"
import type { SpanExporter } from "./telemetry/trace.ts"
import type { TaskTrigger } from "./task.ts"

interface WorkersContext {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException?(): void
  readonly [key: string]: any
}

interface WorkersScheduledController {
  readonly type?: string
  readonly scheduledTime: number
  readonly cron: string
  noRetry(): void
}

interface WorkersQueueMessage {
  readonly id: string
  readonly timestamp: Date
  readonly body: any
  readonly attempts: number
  ack(): void
  retry(options?: { delaySeconds?: number }): void
}

interface WorkersMessageBatch {
  readonly queue: string
  readonly messages: readonly WorkersQueueMessage[]
  readonly metadata: { metrics: { backlogCount: number; backlogBytes: number; oldestMessageTimestamp?: Date } }
  ackAll(): void
  retryAll(options?: { delaySeconds?: number }): void
}

interface WorkersEmailMessage {
  readonly from: string
  readonly to: string
  readonly headers: Headers
  readonly raw: ReadableStream<Uint8Array>
  readonly rawSize: number
  readonly canBeForwarded?: boolean
  setReject(reason: string): void
  forward(rcptTo: string, headers?: Headers): Promise<any>
  reply(message: any): Promise<any>
}

interface WorkersTraceItem {
  readonly event: Record<string, any> | null
  readonly eventTimestamp: number | null
  readonly logs: readonly {
    readonly timestamp: number
    readonly level: string
    readonly message: any
    readonly [key: string]: any
  }[]
  readonly exceptions: readonly {
    readonly timestamp: number
    readonly name: string
    readonly message: string
    readonly stack?: string
    readonly [key: string]: any
  }[]
  readonly scriptName: string | null
  readonly outcome: string
  readonly [key: string]: any
}

export interface ServerHooks extends DocumentHooks {
  request: (event: HamurEvent) => void | Promise<void>
  beforeResponse: (event: HamurEvent, response: Response) => void | Promise<void>
  afterResponse: (event: HamurEvent, response: Response) => void | Promise<void>
  error: (error: unknown, event: HamurEvent, context: ErrorContext) => void | Promise<void>
  /** A server function's error before it is masked; a returned `HamurError` is what the caller gets. */
  "function:error": (
    error: unknown,
    context: { id: string; name: string; event: HamurEvent },
  ) => HamurError | void | Promise<HamurError | void>
  /** Called once per accepted client report, with `server.clientReports` on, and per CSP report with `server.csp.report` on. */
  "client:report": (report: ClientReport, event: HamurEvent) => void | Promise<void>
  /** Runs for every server-side `$fetch` call before it is sent; a returned `Request` replaces it for the hooks after and for the call. */
  "fetch:request": (ctx: { request: Request; event?: HamurEvent }) => Request | void | Promise<Request | void>
  /** Runs for every server-side `$fetch` answer before its body is read. */
  "fetch:response": (ctx: { request: Request; response: Response; event?: HamurEvent }) => void | Promise<void>
  /** A task run nobody awaits failed; `error` is not called, since such a run has no event. */
  "task:error": (
    error: unknown,
    info: { name: string; trigger: TaskTrigger; scheduledTime?: number },
  ) => void | Promise<void>
  /** Called for each `sub` (`"read"`) and `set` (`"write"`) of `server.syncedState`; a throw refuses that key only. */
  "syncedState:access": (ctx: {
    event: HamurEvent
    room: string
    key: string
    mode: "read" | "write"
  }) => void | Promise<void>
  close: () => void | Promise<void>
  "cloudflare:scheduled": (ctx: {
    controller: WorkersScheduledController
    env: unknown
    context: WorkersContext
  }) => void | Promise<void>
  "cloudflare:queue": (ctx: {
    batch: WorkersMessageBatch
    env: unknown
    context: WorkersContext
  }) => void | Promise<void>
  "cloudflare:email": (ctx: {
    message: WorkersEmailMessage
    env: unknown
    context: WorkersContext
  }) => void | Promise<void>
  "cloudflare:tail": (ctx: {
    events: readonly WorkersTraceItem[]
    env: unknown
    context: WorkersContext
  }) => void | Promise<void>
}

export interface HamurServer {
  hooks: Hooks<ServerHooks>
  /** The runtime config with every `env("NAME")` resolved at server start, frozen. */
  readonly runtimeConfig: HamurRuntimeConfig & Record<string, unknown>
  /** The server logger. */
  log: Logger
  /** Adds a log sink and returns its remover; its `flush` runs at drain and, on serverless presets, after each request that logged. */
  addLogSink(sink: LogSink): () => void
  /** Adds a span exporter and returns its remover; with tracing off it is never called. */
  addSpanExporter(exporter: SpanExporter): () => void
  /** Adds a metric exporter and returns its remover; with metrics off it is never called. */
  addMetricExporter(exporter: MetricExporter): () => void
}

export type ServerPlugin = (server: HamurServer) => void | Promise<void>

export function definePlugin(plugin: ServerPlugin): ServerPlugin {
  if (typeof plugin !== "function") throw new DiagnosticError(HAMUR_E2394, { call: "definePlugin", verb: "needs" })
  return plugin
}
