import type { DevHook } from "hamur/kit"
import type { SpanRow } from "../dev/timeline.ts"

export type EventKind = "navigation" | "hydration" | "update" | "middleware" | "loader" | "read" | "fetch" | "chunk"

/** One client event on the Timeline; `start` and `end` are epoch milliseconds. */
export interface TimelineEvent {
  id: string
  kind: EventKind
  name: string
  start: number
  end: number
  /** The trace id of a loader or a read and the span id it sent as `traceparent`'s parent. */
  trace?: string
  span?: string
  detail: Record<string, string>
}

export interface MarkLike {
  name: string
  startTime: number
  duration: number
  detail?: unknown
}

export interface ResourceLike {
  name: string
  initiatorType: string
  startTime: number
  duration: number
}

/** A line of the waterfall: a client event (depth 0) or a server span below it. */
export interface TimelineRow {
  id: string
  kind: EventKind | "server"
  label: string
  start: number
  end: number
  depth: number
  detail: Record<string, string>
}

const PANEL_PATHS = /\/_hamur\/(?:devtools|reload|logs|overlay)(?:[/?]|$)/
/** The marks that name what ran, by the start of their name. */
const NAMED: ReadonlyArray<[prefix: string, kind: EventKind]> = [
  ["hamur:middleware:", "middleware"],
  ["hamur:loader:", "loader"],
  ["hamur:read:", "read"],
]
const CHUNK = /\.(?:m?js|css)(?:$|\?)/

function hamurDetail(mark: MarkLike) {
  const detail = mark.detail as { hamur?: Record<string, unknown> } | null | undefined
  const hamur = detail?.hamur ?? {}
  const text = (value: unknown) => (typeof value === "string" ? value : undefined)
  return {
    name: text(hamur.name),
    phase: text(hamur.phase),
    level: text(hamur.level),
    trace: text(hamur.trace),
    span: text(hamur.span),
  }
}

/** The client events of the page: its `hamur:*` measures and the fetches and script and style loads Resource Timing recorded. */
export function clientEvents(
  marks: readonly MarkLike[],
  resources: readonly ResourceLike[],
  timeOrigin: number,
): TimelineEvent[] {
  const events: TimelineEvent[] = []
  const at = (entry: { startTime: number; duration: number }) => ({
    start: timeOrigin + entry.startTime,
    end: timeOrigin + entry.startTime + entry.duration,
  })
  marks.forEach((mark, index) => {
    const { name, phase, level, trace, span } = hamurDetail(mark)
    if (mark.name === "hamur:navigation") {
      const kind: EventKind = phase === "hydrate" ? "hydration" : phase === "update" ? "update" : "navigation"
      events.push({ id: `navigation:${index}`, kind, name: name ?? "", ...at(mark), detail: { phase: phase ?? "" } })
      return
    }
    const named = NAMED.find(([prefix]) => mark.name.startsWith(prefix))
    if (!named) return
    const [prefix, kind] = named
    events.push({
      id: `${kind}:${index}`,
      kind,
      name: mark.name.slice(prefix.length),
      ...at(mark),
      ...(trace ? { trace } : {}),
      ...(span ? { span } : {}),
      detail: { ...(level === undefined ? {} : { level }), ...(trace ? { trace, span: span ?? "" } : {}) },
    })
  })
  resources.forEach((resource, index) => {
    let path: string
    try {
      const url = new URL(resource.name, "http://page.invalid")
      path = `${url.pathname}${url.search}`
    } catch {
      return
    }
    if (PANEL_PATHS.test(path)) return
    const kind: EventKind | undefined = CHUNK.test(path)
      ? "chunk"
      : resource.initiatorType === "fetch" || resource.initiatorType === "xmlhttprequest"
        ? "fetch"
        : undefined
    if (kind)
      events.push({
        id: `${kind}:${index}`,
        kind,
        name: path,
        ...at(resource),
        detail: { initiator: resource.initiatorType },
      })
  })
  return events.sort((a, b) => a.start - b.start || a.end - b.end)
}

/** The spans of `spans` below the span `parentId`, children after their parent and by start; `depth` 1 is a child of `parentId`. */
export function nestSpans(spans: readonly SpanRow[], parentId: string): Array<{ span: SpanRow; depth: number }> {
  const children = new Map<string, SpanRow[]>()
  for (const span of spans) {
    if (span.parentSpanId === undefined) continue
    const list = children.get(span.parentSpanId)
    if (list) list.push(span)
    else children.set(span.parentSpanId, [span])
  }
  const seen = new Set<string>()
  const walk = (parent: string, depth: number): Array<{ span: SpanRow; depth: number }> =>
    (children.get(parent) ?? [])
      .sort((a, b) => a.startTime - b.startTime)
      .flatMap((span) => {
        if (seen.has(span.spanId)) return []
        seen.add(span.spanId)
        return [{ span, depth }, ...walk(span.spanId, depth + 1)]
      })
  return walk(parentId, 1)
}

/** The waterfall rows: each event, then the server spans of its trace nested below it by `traceparent`. */
export function timelineRows(
  events: readonly TimelineEvent[],
  spansByTrace: ReadonlyMap<string, readonly SpanRow[]>,
): TimelineRow[] {
  return events.flatMap((event): TimelineRow[] => {
    const row: TimelineRow = {
      id: event.id,
      kind: event.kind,
      label: event.name,
      start: event.start,
      end: event.end,
      depth: 0,
      detail: event.detail,
    }
    const spans = event.trace && event.span ? spansByTrace.get(event.trace) : undefined
    if (!spans || !event.span) return [row]
    const nested = nestSpans(spans, event.span).map(({ span, depth }): TimelineRow => {
      const detail: Record<string, string> = {
        kind: span.kind,
        status: span.status.code,
        ...(span.status.message ? { message: span.status.message } : {}),
      }
      for (const [key, value] of Object.entries(span.attributes))
        detail[key] = typeof value === "string" ? value : JSON.stringify(value)
      return {
        id: `${event.id}:${span.spanId}`,
        kind: "server",
        label: span.name,
        start: span.startTime,
        end: span.endTime,
        depth,
        detail,
      }
    })
    return [row, ...nested]
  })
}

export interface HookRow {
  hook: string
  kind: "build" | "app" | "server"
  calls: number
  totalMs: number
}

/** The Hooks view: the runner's build and server hooks, and the app hooks the page measured (`hamur:hook:<name>`), most time first. */
export function hookRows(runner: readonly DevHook[], marks: readonly MarkLike[]): HookRow[] {
  const app = new Map<string, HookRow>()
  for (const mark of marks) {
    if (!mark.name.startsWith("hamur:hook:")) continue
    const hook = mark.name.slice("hamur:hook:".length)
    const row = app.get(hook) ?? { hook, kind: "app" as const, calls: 0, totalMs: 0 }
    row.calls++
    row.totalMs += mark.duration
    app.set(hook, row)
  }
  return [...runner, ...app.values()].sort((a, b) => b.totalMs - a.totalMs || a.hook.localeCompare(b.hook))
}

/** `1.234` → `1.2 ms`, `1234` → `1.23 s`. */
export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms.toFixed(1)} ms`
}

/** A tick distance of 1, 2 or 5 times a power of ten that puts at most `max` ticks on `total` milliseconds. */
export function tickStep(total: number, max = 6): number {
  const raw = Math.max(total, 1) / max
  const power = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => step >= raw) ?? power * 10
}
