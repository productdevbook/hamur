import type { Hooks } from "../hooks/index.ts"
import { REPORT_SPANS_MAX, type ClientReport, type ClientTraceSpan } from "../shared/client-reports.ts"
import type { AppHooks } from "./hooks.ts"
import { timedResent } from "./timing.ts"

const CHUNK_FILE = /^[\w.-]+\.m?js$/
const TRACEPARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}/

const now = () => performance.timeOrigin + performance.now()

function randomId(length: 8 | 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

interface Navigation {
  traceId: string
  spanId: string
  parentSpanId: string
  start: number
  startMark: number
  spans: ClientTraceSpan[]
}

/** Queues one `trace` report per finished client navigation; only `#hamur/client-reports` with `server.clientReports.traces` on imports it. */
export function installTraceReports(
  app: { hooks: Hooks<AppHooks> },
  push: (report: ClientReport) => void,
  maxPerPage: number,
  baseURL: string,
): void {
  let navigation: Navigation | undefined
  let sent = 0
  const functions = `${baseURL.replace(/\/+$/, "")}/_hamur/fn/`

  app.hooks.hook("page:start", (_route, info) => {
    const parent = TRACEPARENT.exec(document.querySelector<HTMLMetaElement>('meta[name="traceparent"]')?.content ?? "")
    if (!parent || info?.refresh) return void (navigation = undefined)
    navigation = {
      traceId: parent[1]!,
      spanId: randomId(8),
      parentSpanId: parent[2]!,
      start: info?.startTime === undefined ? now() : performance.timeOrigin + info.startTime,
      startMark: info?.startTime ?? performance.now(),
      spans: [],
    }
  })

  app.hooks.hook("page:finish", (_route, info) => {
    const current = navigation
    if (!current || info?.refresh) return
    navigation = undefined
    const child = (name: string, start: number, end: number) =>
      current.spans.push({
        traceId: current.traceId,
        spanId: randomId(8),
        parentSpanId: current.spanId,
        name,
        start,
        end,
      })
    for (const entry of performance.getEntriesByType("resource")) {
      if (entry.startTime < current.startMark) continue
      const file = new URL(entry.name).pathname.split("/").pop()!
      if (CHUNK_FILE.test(file))
        child(
          `chunk ${file}`,
          performance.timeOrigin + entry.startTime,
          performance.timeOrigin + entry.startTime + entry.duration,
        )
    }
    const spans: ClientTraceSpan[] = [
      {
        traceId: current.traceId,
        spanId: current.spanId,
        parentSpanId: current.parentSpanId,
        name: `navigate ${location.pathname}`,
        start: current.start,
        end: now(),
      },
      ...current.spans,
    ]
    if (sent++ < maxPerPage) push({ type: "trace", spans: spans.slice(0, REPORT_SPANS_MAX) })
  })

  const original = globalThis.fetch
  globalThis.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
    const current = navigation
    const url = current && new URL(input instanceof Request ? input.url : String(input), location.href)
    const name =
      url && url.origin === location.origin
        ? url.pathname.startsWith(functions)
          ? `handler ${url.pathname.slice(functions.length).split("/")[0]}`
          : url.pathname.endsWith("/_payload.json")
            ? `GET ${url.pathname}`
            : undefined
        : undefined
    if (!current || name === undefined) return original.call(globalThis, input, init)
    const spanId = randomId(8)
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    const given = import.meta.dev === false ? null : headers.get("traceparent")
    if (given) timedResent(given, current.traceId, spanId)
    headers.set("traceparent", `00-${current.traceId}-${spanId}-01`)
    const start = now()
    const request = original.call(globalThis, input, { ...init, headers })
    const end = () =>
      void current.spans.push({
        traceId: current.traceId,
        spanId,
        parentSpanId: current.spanId,
        name,
        start,
        end: now(),
      })
    request.then(end, end)
    return request
  } as typeof fetch
}
