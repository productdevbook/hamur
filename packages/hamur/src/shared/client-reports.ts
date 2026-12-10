/** Where a client error came from. */
export type AppErrorSource = "render" | "navigation" | "plugin" | "hook" | "chunk" | "window" | "rejection" | "island"

/** `console` is an error the client logged through `logClient` that no `app:error` source claimed first. */
export type ClientErrorSource = AppErrorSource | "console"

export type WebVitalName = "LCP" | "INP" | "CLS" | "FCP" | "TTFB"
export type WebVitalRating = "good" | "needs-improvement" | "poor"

export interface ClientErrorReport {
  type: "error"
  message: string
  stack?: string
  source: ClientErrorSource
  status?: number
  route: string
  path: string
  time: number
  buildId?: string
  traceparent?: string
}

export interface ClientVitalReport {
  type: "vital"
  name: WebVitalName
  /** Milliseconds, except CLS, which has no unit. */
  value: number
  rating: WebVitalRating
  route: string
  path: string
  navigationType: string
}

/** One committed client navigation; `from` and `to` are pathnames, the times integer ms. */
export interface ClientNavigationReport {
  type: "navigation"
  from: string
  to: string
  route: string
  duration: number
  dataMs: number
  chunkMs: number
  renderMs: number
  time: number
  buildId?: string
}

/** The client JS files a page load or a client navigation fetched, as file names without the base path. */
export interface ClientChunksReport {
  type: "chunks"
  route: string
  path: string
  chunks: string[]
  buildId?: string
}

/** One span of a client navigation; ids are lower-case hex, times ms since the epoch. */
export interface ClientTraceSpan {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  start: number
  end: number
}

/** The spans of one client navigation, at most `REPORT_SPANS_MAX`. */
export interface ClientTraceReport {
  type: "trace"
  spans: ClientTraceSpan[]
}

/** A Content Security Policy violation the browser reported; `documentURL` is origin and path, without the query. */
export interface ClientCspReport {
  type: "csp"
  effectiveDirective: string
  blockedURL: string
  documentURL: string
  disposition: "enforce" | "report"
  sample?: string
}

export type ClientReport =
  | ClientErrorReport
  | ClientVitalReport
  | ClientNavigationReport
  | ClientChunksReport
  | ClientTraceReport
  | ClientCspReport

export const CLIENT_ERROR_SOURCES: readonly ClientErrorSource[] = [
  "render",
  "navigation",
  "plugin",
  "hook",
  "chunk",
  "window",
  "rejection",
  "island",
  "console",
]
export const WEB_VITALS: readonly WebVitalName[] = ["LCP", "INP", "CLS", "FCP", "TTFB"]
export const WEB_VITAL_RATINGS: readonly WebVitalRating[] = ["good", "needs-improvement", "poor"]

export const REPORT_MESSAGE_MAX = 1000
export const REPORT_STACK_MAX = 4000
export const REPORT_BODY_MAX = 16384
export const REPORTS_PER_REQUEST_MAX = 20
export const REPORT_CHUNKS_MAX = 100
export const REPORT_SPANS_MAX = 64
export const REPORT_SPAN_NAME_MAX = 256
