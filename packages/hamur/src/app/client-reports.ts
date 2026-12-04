import type { Hooks } from "../hooks/index.ts"
import {
  REPORT_MESSAGE_MAX,
  REPORT_STACK_MAX,
  REPORTS_PER_REQUEST_MAX,
  type ClientErrorSource,
  type ClientReport,
} from "../shared/client-reports.ts"
import { setLogReporter } from "./client-log.ts"
import { navigationTiming } from "./navigation.ts"
import type { AppHooks } from "./hooks.ts"

export interface ClientReportsOptions {
  /** The endpoint, `baseURL` included. */
  path: string
  errors: boolean
  /** The share of page loads that report vitals, 0 for none. */
  vitals: number
  maxPerPage: number
  navigations: boolean
  /** `installChunkReports`, passed only with `server.clientReports.chunks` on so the code is not in other bundles. */
  chunks?: (app: ClientReportsApp, push: (report: ClientReport) => void, maxPerPage: number, buildId?: string) => void
  /** `installTraceReports` with the base path bound, passed only with `server.clientReports.traces` on. */
  traces?: (app: ClientReportsApp, push: (report: ClientReport) => void, maxPerPage: number) => void
}

export interface ClientReportsApp {
  hooks: Hooks<AppHooks>
}

// The server takes 16384 UTF-8 bytes and 20 reports per request; the rest of the 16384 is the envelope and commas.
const BATCH_BYTES = 16300

const byteLength = (text: string) => new Blob([text]).size

/** Queues client errors, client navigations and the document's web vitals and sends them to `options.path`; resolves once the vitals collector runs. */
export function installClientReports(
  app: ClientReportsApp,
  { path, errors, vitals, maxPerPage, navigations, chunks, traces }: ClientReportsOptions,
  buildId?: string,
): Promise<void> {
  let route = ""
  const queue: ClientReport[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let sent = 0
  const seen = new Set<string>()

  let activating = false
  const flush = () => {
    if ((document as Document & { prerendering?: boolean }).prerendering) {
      if (!activating) document.addEventListener("prerenderingchange", flush, { once: true })
      activating = true
      return
    }
    activating = false
    let batch: string[] = []
    let size = 0
    const post = () => {
      const body = new Blob([`{"reports":[${batch}]}`], { type: "text/plain" })
      if (!navigator.sendBeacon?.(path, body)) fetch(path, { method: "POST", body, keepalive: true }).catch(() => {})
      batch = []
      size = 0
    }
    for (const report of queue.splice(0)) {
      let text = JSON.stringify(report)
      if (byteLength(text) > BATCH_BYTES && "stack" in report) text = JSON.stringify({ ...report, stack: undefined })
      const bytes = byteLength(text)
      if (batch.length && (batch.length >= REPORTS_PER_REQUEST_MAX || size + bytes > BATCH_BYTES)) post()
      batch.push(text)
      size += bytes
    }
    if (batch.length) post()
  }
  const where = () => ({ route, path: location.pathname })

  app.hooks.hook("page:finish", (to) => void (route = to.name))
  chunks?.(app, (report) => queue.push(report), maxPerPage, buildId)
  traces?.(app, (report) => queue.push(report), maxPerPage)

  if (errors) {
    const add = (thrown: unknown, source: ClientErrorSource, status?: number) => {
      const cause = (thrown as { cause?: unknown } | null)?.cause
      const error = cause instanceof Error ? cause : thrown
      const isError = error instanceof Error
      const stack = isError ? error.stack : undefined
      const message = String(
        isError ? error.message : ((error as { message?: unknown } | null)?.message ?? error),
      ).slice(0, REPORT_MESSAGE_MAX)
      const key = `${message}\n${stack?.split("\n")[1] ?? ""}`
      if (seen.has(key) || seen.size >= maxPerPage) return
      seen.add(key)
      queue.push({
        type: "error",
        message,
        source,
        ...where(),
        time: Date.now(),
        stack: stack?.slice(0, REPORT_STACK_MAX),
        status,
        buildId,
        traceparent: document.querySelector<HTMLMetaElement>('meta[name="traceparent"]')?.content,
      })
      clearTimeout(timer)
      timer = setTimeout(flush, 1000)
    }
    app.hooks.hook("app:error", (error, info) => add(error, info.source, error.status))
    setLogReporter((value) => add(value, "console"))
  }

  if (navigations)
    app.hooks.hook("page:rendered", (to) => {
      const timing = navigationTiming(to)
      if (timing && sent++ < maxPerPage)
        queue.push({ type: "navigation", ...timing, route: to.name, time: Date.now(), buildId })
    })

  let finishVitals: (() => void) | undefined
  addEventListener("visibilitychange", () => {
    if (document.visibilityState == "hidden") {
      finishVitals?.()
      flush()
    }
  })

  if (!(Math.random() < vitals)) return Promise.resolve()

  return import("./web-vitals.ts").then(({ collectVitals }) => {
    finishVitals = collectVitals(app, ({ name, value, rating, navigationType }) =>
      queue.push({ type: "vital", name, value, rating, ...where(), navigationType }),
    )
  })
}
