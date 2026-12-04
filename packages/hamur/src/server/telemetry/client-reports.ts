import type { Logger } from "../../log/index.ts"
import {
  CLIENT_ERROR_SOURCES,
  REPORT_BODY_MAX,
  REPORT_MESSAGE_MAX,
  REPORT_STACK_MAX,
  REPORT_CHUNKS_MAX,
  REPORTS_PER_REQUEST_MAX,
  REPORT_SPAN_NAME_MAX,
  REPORT_SPANS_MAX,
  WEB_VITAL_RATINGS,
  WEB_VITALS,
  type ClientCspReport,
  type ClientReport,
  type ClientTraceSpan,
} from "../../shared/client-reports.ts"
import type { HamurEvent } from "../event.ts"
import { DEFAULT_BUCKETS, useMetrics } from "./metrics.ts"
import type { Tracer } from "./trace.ts"
import { RecordingSpan, type ReadonlySpan } from "./trace.ts"
import { parseTraceparent } from "./traceparent.ts"

/** `server.clientReports` resolved. */
export interface ClientReportsSetting {
  path: string
  errors: boolean
  vitals: boolean | number
  maxPerPage: number
  navigations?: boolean
  /** Take `chunks` reports. */
  chunks?: boolean
  /** Take `trace` reports. */
  traces?: boolean
}

export interface ClientReportsContext {
  baseURL: string
  /** `server.csp.report` is on, so the endpoint takes CSP reports. */
  csp?: boolean
  /** The policy is sent Report-Only, so a CSP report without `disposition` is `report`. */
  cspReportOnly?: boolean
  /** The server logger; reports are written through a child named `client`, CSP reports through one named `csp`. */
  log: Logger
  /** The event the `client:report` hook gets for this request. */
  event(request: Request, env?: unknown): HamurEvent
  /** Calls the server hook; a throw is the caller's to report. */
  hook(report: ClientReport, event: HamurEvent): Promise<void>
  onHookError(error: unknown, event: HamurEvent): void
  /** The tracer while tracing is on. */
  tracer(): Tracer | undefined
  /** Page route names; a vital's or navigation's `route` outside the set is recorded as `unknown` so a client cannot add metric series. */
  routes?: ReadonlySet<string>
  now?: () => number
}

export interface ClientReports {
  matches(url: string): boolean
  handle(request: Request, env?: unknown): Promise<Response>
}

export const REPORTS_PER_SECOND = 100
const PATH_MAX = 512
const ROUTE_MAX = 200
const SHORT_MAX = 64
const TRACEPARENT = /^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}/
const ALLOWED_TYPES = /^(?:text\/plain|application\/json)\s*(?:;|$)/i
const CSP_TYPES = /^application\/(?:reports\+json|csp-report)\s*(?:;|$)/i
const URL_MAX = 2048
const CHUNK_FILE = /^[\w.-]+\.m?js$/
const SAMPLE_MAX = 256
const TRACE_ID = /^(?!0{32}$)[0-9a-f]{32}$/
const SPAN_ID = /^(?!0{16}$)[0-9a-f]{16}$/
const SPAN_MAX_MS = 3_600_000
const UNIT_SECONDS = new Set(["LCP", "INP", "FCP", "TTFB"])

const pathOf = (url: string): number => url.indexOf("/", url.indexOf("//") + 2)

function joinBase(baseURL: string, path: string): string {
  return `${baseURL.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`
}

const reply = (status: number, headers?: Record<string, string>) =>
  new Response(null, { status, headers: { "cache-control": "no-store", ...headers } })

/** Client text goes into log lines: control characters (a forged line) become a space, a newline its escape. */
const clean = (text: string): string =>
  text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, (char) => (char === "\n" ? "\\n" : " "))

const text = (value: unknown, max: number): string | undefined =>
  typeof value === "string" ? clean(value).slice(0, max) : undefined
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)
const duration = (value: unknown): number | undefined => (finite(value) && value >= 0 ? Math.round(value) : undefined)
const pathname = (value: unknown): string | undefined => text(value, PATH_MAX)?.split(/[?#]/)[0]

function traceSpan(value: unknown): ClientTraceSpan | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const raw = value as Record<string, unknown>
  const { traceId, spanId, parentSpanId, name, start, end } = raw
  if (typeof traceId !== "string" || !TRACE_ID.test(traceId) || typeof spanId !== "string" || !SPAN_ID.test(spanId))
    return undefined
  if (parentSpanId !== undefined && (typeof parentSpanId !== "string" || !SPAN_ID.test(parentSpanId))) return undefined
  if (
    typeof name !== "string" ||
    name.length < 1 ||
    name.length > REPORT_SPAN_NAME_MAX ||
    !finite(start) ||
    !finite(end) ||
    start <= 0 ||
    end < start ||
    end - start > SPAN_MAX_MS
  )
    return undefined
  return { traceId, spanId, ...(parentSpanId === undefined ? {} : { parentSpanId }), name: clean(name), start, end }
}

function validate(value: unknown): ClientReport | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const raw = value as Record<string, unknown>
  const path = text(raw.path, PATH_MAX)?.split(/[?#]/)[0] ?? ""
  const route = text(raw.route, ROUTE_MAX) ?? ""
  if (raw.type === "error") {
    const message = text(raw.message, REPORT_MESSAGE_MAX)
    if (message === undefined || !CLIENT_ERROR_SOURCES.includes(raw.source as never)) return undefined
    const report: ClientReport = {
      type: "error",
      message,
      source: raw.source as never,
      route,
      path,
      time: finite(raw.time) ? raw.time : 0,
    }
    const stack = text(raw.stack, REPORT_STACK_MAX)
    if (stack) report.stack = stack
    if (Number.isInteger(raw.status) && (raw.status as number) >= 100 && (raw.status as number) <= 599)
      report.status = raw.status as number
    const buildId = text(raw.buildId, SHORT_MAX)
    if (buildId) report.buildId = buildId
    if (typeof raw.traceparent === "string" && TRACEPARENT.test(raw.traceparent) && parseTraceparent(raw.traceparent))
      report.traceparent = raw.traceparent.slice(0, 55)
    return report
  }
  if (raw.type === "vital") {
    if (
      !WEB_VITALS.includes(raw.name as never) ||
      !WEB_VITAL_RATINGS.includes(raw.rating as never) ||
      !finite(raw.value) ||
      raw.value < 0
    )
      return undefined
    return {
      type: "vital",
      name: raw.name as never,
      value: raw.value,
      rating: raw.rating as never,
      route,
      path,
      navigationType: text(raw.navigationType, SHORT_MAX) ?? "",
    }
  }
  if (raw.type === "navigation") {
    const [from, to, total, dataMs, chunkMs, renderMs] = [
      pathname(raw.from),
      pathname(raw.to),
      duration(raw.duration),
      duration(raw.dataMs),
      duration(raw.chunkMs),
      duration(raw.renderMs),
    ]
    if (
      from === undefined ||
      to === undefined ||
      total === undefined ||
      dataMs === undefined ||
      chunkMs === undefined ||
      renderMs === undefined
    )
      return undefined
    const report: ClientReport = {
      type: "navigation",
      from,
      to,
      route,
      duration: total,
      dataMs,
      chunkMs,
      renderMs,
      time: finite(raw.time) ? raw.time : 0,
    }
    const buildId = text(raw.buildId, SHORT_MAX)
    if (buildId) report.buildId = buildId
    return report
  }
  if (raw.type === "chunks") {
    if (!Array.isArray(raw.chunks)) return undefined
    const chunks = raw.chunks.slice(0, REPORT_CHUNKS_MAX).map((chunk) => text(chunk, SHORT_MAX))
    if (chunks.some((chunk) => chunk === undefined || !CHUNK_FILE.test(chunk))) return undefined
    const report: ClientReport = { type: "chunks", route, path, chunks: chunks as string[] }
    const buildId = text(raw.buildId, SHORT_MAX)
    if (buildId) report.buildId = buildId
    return report
  }
  if (raw.type === "trace") {
    if (!Array.isArray(raw.spans)) return undefined
    const spans: ClientTraceSpan[] = []
    for (const item of raw.spans.slice(0, REPORT_SPANS_MAX)) {
      const span = traceSpan(item)
      if (span) spans.push(span)
    }
    return { type: "trace", spans }
  }
  return undefined
}

/** Origin and path of a network URL, whose query may hold tokens; `undefined` for anything else. */
function originAndPath(raw: string): string | undefined {
  try {
    const url = new URL(raw)
    if (["http:", "https:", "ws:", "wss:"].includes(url.protocol)) return `${url.origin}${url.pathname}`
  } catch {}
  return undefined
}

function documentURL(value: unknown): string | undefined {
  const raw = text(value, URL_MAX)
  return raw === undefined ? undefined : (originAndPath(raw) ?? raw.split(/[?#]/)[0])
}

/** A keyword such as `inline`, `eval` or `data` stays as sent. */
function blockedURL(value: unknown): string | undefined {
  const raw = text(value, URL_MAX)
  return raw === undefined ? undefined : (originAndPath(raw) ?? raw)
}

function cspReport(raw: Record<string, unknown>, legacy: boolean, reportOnly: boolean): ClientCspReport | undefined {
  const field = (name: string, old: string) => raw[legacy ? old : name]
  const effectiveDirective = text(
    field("effectiveDirective", "effective-directive") ?? (legacy ? raw["violated-directive"] : undefined),
    SHORT_MAX,
  )?.split(" ")[0]
  const documentURLText = documentURL(field("documentURL", "document-uri"))
  const blocked = blockedURL(field("blockedURL", "blocked-uri") ?? "")
  // Firefox and Safari often leave `disposition` out of an application/csp-report body.
  const disposition = field("disposition", "disposition") ?? (reportOnly ? "report" : "enforce")
  if (
    !effectiveDirective ||
    documentURLText === undefined ||
    blocked === undefined ||
    (disposition !== "enforce" && disposition !== "report")
  )
    return undefined
  const report: ClientCspReport = {
    type: "csp",
    effectiveDirective,
    blockedURL: blocked,
    documentURL: documentURLText,
    disposition,
  }
  const sample = text(field("sample", "script-sample"), SAMPLE_MAX)
  if (sample) report.sample = sample
  return report
}

/** `application/csp-report` is one `{ "csp-report": {...} }`; `application/reports+json` a list of `csp-violation` entries. */
function cspReports(parsed: unknown, legacy: boolean, reportOnly: boolean): ClientCspReport[] | undefined {
  if (legacy) {
    const body = (parsed as { "csp-report"?: unknown } | null)?.["csp-report"]
    const report =
      typeof body === "object" && body !== null
        ? cspReport(body as Record<string, unknown>, true, reportOnly)
        : undefined
    return report && [report]
  }
  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > REPORTS_PER_REQUEST_MAX) return undefined
  const reports: ClientCspReport[] = []
  for (const entry of parsed as Array<{ type?: unknown; body?: unknown } | null>) {
    const body = entry?.body
    if (entry?.type !== "csp-violation" || typeof body !== "object" || body === null) return undefined
    const report = cspReport(body as Record<string, unknown>, false, reportOnly)
    if (!report) return undefined
    reports.push(report)
  }
  return reports
}

/** Reads at most `limit` bytes; `undefined` when the body is larger. */
async function readLimited(request: Request, limit: number): Promise<string | undefined> {
  const length = Number(request.headers.get("content-length"))
  if (Number.isFinite(length) && length > limit) return undefined
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = request.body?.getReader()
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel().catch(() => {})
        return undefined
      }
      chunks.push(value)
    }
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}

export function formatVital(report: Extract<ClientReport, { type: "vital" }>): string {
  return `${report.name} ${report.name === "CLS" ? report.value : `${Math.round(report.value)}ms`} ${report.rating} ${report.path}`
}

/** `POST <baseURL>_hamur/reports`; with `setting` false it takes only the CSP reports of `context.csp`. */
export function createClientReports(
  setting: ClientReportsSetting | false,
  context: ClientReportsContext,
): ClientReports {
  const { log, now = Date.now } = context
  const client = log.child({ name: "client" })
  const cspLog = log.child({ name: "csp" })
  const path = joinBase(context.baseURL, setting ? setting.path : "/_hamur/reports")
  const clientBudget = budget()
  // CSP reports come unauthenticated from any site, so their own budget keeps a flood from starving the client reports.
  const cspBudget = budget()
  let vitalMetric: ReturnType<ReturnType<typeof useMetrics>["histogram"]> | undefined
  let navigationMetric: ReturnType<ReturnType<typeof useMetrics>["histogram"]> | undefined

  function budget(): (wanted: number) => number {
    let second = 0
    let count = 0
    return (wanted) => {
      const current = Math.floor(now() / 1000)
      if (current !== second) {
        second = current
        count = 0
      }
      const room = Math.max(0, Math.min(wanted, REPORTS_PER_SECOND - count))
      count += room
      return room
    }
  }

  function recordVital(report: Extract<ClientReport, { type: "vital" }>): void {
    vitalMetric ??= useMetrics().histogram("hamur.web_vitals", {
      description: "Core web vitals of document loads: LCP, INP, FCP and TTFB in seconds, CLS without a unit.",
    })
    const route = context.routes?.has(report.route) ? report.route : "unknown"
    vitalMetric.record(UNIT_SECONDS.has(report.name) ? report.value / 1000 : report.value, {
      vital: report.name,
      route,
      rating: report.rating,
    })
  }

  function recordNavigation(report: Extract<ClientReport, { type: "navigation" }>): void {
    navigationMetric ??= useMetrics().histogram("hamur.client_navigation", {
      description: "Client navigations, from the click or navigate() call to the page on screen, in ms.",
      unit: "ms",
      buckets: DEFAULT_BUCKETS.map((bound) => bound * 1000),
    })
    navigationMetric.record(report.duration, { route: context.routes?.has(report.route) ? report.route : "unknown" })
  }

  function recordSpan(report: Extract<ClientReport, { type: "error" }>): void {
    const tracer = context.tracer()
    const parent = report.traceparent === undefined ? undefined : parseTraceparent(report.traceparent)
    if (!tracer || !parent) return
    const span = new RecordingSpan(tracer.processor, parent.traceId, parent.parentId, "client error", "internal", {
      "hamur.client.source": report.source,
      "url.path": report.path,
      ...(report.route ? { "http.route": report.route } : {}),
    })
    span.addEvent("exception", {
      "exception.message": report.message,
      ...(report.stack ? { "exception.stacktrace": report.stack } : {}),
    })
    span.setStatus("error", report.message)
    span.end()
  }

  function recordTrace(report: Extract<ClientReport, { type: "trace" }>): void {
    const tracer = context.tracer()
    if (!tracer) return
    for (const span of report.spans) {
      const exported: ReadonlySpan = {
        traceId: span.traceId,
        spanId: span.spanId,
        ...(span.parentSpanId === undefined ? {} : { parentSpanId: span.parentSpanId }),
        name: span.name,
        kind: "client",
        startTime: span.start,
        endTime: span.end,
        attributes: { "hamur.client": true },
        events: [],
        status: { code: "unset" },
      }
      tracer.processor.onEnd(exported)
    }
  }

  async function accept(report: ClientReport, event: HamurEvent): Promise<void> {
    await context.hook(report, event).catch((error) => context.onHookError(error, event))
    if (report.type === "csp") {
      cspLog.warn(`${report.effectiveDirective} blocked ${report.blockedURL} on ${report.documentURL}`, { ...report })
    } else if (report.type === "error") {
      const { message, time, ...fields } = report
      client.error(message, { ...fields, clientTime: time })
      recordSpan(report)
    } else if (report.type === "navigation") {
      const { time, ...fields } = report
      client.info(`navigation ${report.from} → ${report.to} ${report.duration}ms`, { ...fields, clientTime: time })
      recordNavigation(report)
    } else if (report.type === "trace") {
      recordTrace(report)
    } else if (report.type === "chunks") {
      client.info(`chunks ${report.path} ${report.chunks.join(" ")}`, { ...report })
    } else {
      const { name, ...fields } = report
      client.info(formatVital(report), { vital: name, ...fields })
      recordVital(report)
    }
  }

  return {
    matches(url) {
      const at = pathOf(url)
      if (at === -1 || !url.startsWith(path, at)) return false
      const next = url.charCodeAt(at + path.length)
      return Number.isNaN(next) || next === 63 || next === 35
    },
    async handle(request, env) {
      if (request.method !== "POST") return reply(405, { allow: "POST" })
      const contentType = request.headers.get("content-type") ?? ""
      // The browser sends a CSP report itself, cross-site included, so Sec-Fetch-Site says nothing about the page.
      const csp = context.csp === true && CSP_TYPES.test(contentType)
      const site = request.headers.get("sec-fetch-site")
      if (!csp && site !== null && site !== "same-origin") return reply(403)
      if (!csp && !(setting && ALLOWED_TYPES.test(contentType))) return reply(415)
      const body = await readLimited(request, REPORT_BODY_MAX)
      if (body === undefined) return reply(413)
      let parsed: unknown
      try {
        parsed = JSON.parse(body)
      } catch {
        return reply(400)
      }
      let reports: ClientReport[]
      if (csp) {
        const found = cspReports(parsed, /^application\/csp-report/i.test(contentType), context.cspReportOnly === true)
        if (!found) return reply(400)
        reports = found
      } else {
        const list = (parsed as { reports?: unknown } | null)?.reports
        if (!Array.isArray(list) || list.length < 1 || list.length > REPORTS_PER_REQUEST_MAX) return reply(400)
        reports = []
        for (const item of list) {
          const report = validate(item)
          if (!report) return reply(400)
          reports.push(report)
        }
      }
      const room = (csp ? cspBudget : clientBudget)(reports.length)
      if (room < reports.length)
        (csp ? cspLog : client).debug(
          `dropped ${reports.length - room} ${csp ? "CSP" : "client"} reports over ${REPORTS_PER_SECOND} per second`,
        )
      const wanted = reports
        .slice(0, room)
        .filter(
          (report) =>
            report.type === "csp" ||
            (setting &&
              (report.type === "error"
                ? setting.errors
                : report.type === "navigation"
                  ? setting.navigations !== false
                  : report.type === "chunks"
                    ? setting.chunks === true
                    : report.type === "trace"
                      ? setting.traces === true
                      : setting.vitals !== false)),
        )
      if (wanted.length) {
        const event = context.event(request, env)
        for (const report of wanted) await accept(report, event)
      }
      return reply(204)
    },
  }
}
