import { REDACTED, type DevSpan, type Redactor } from "hamur/kit"

/** `api/spans`: a server span of one trace, its attributes redacted by the redactor's rule. */
export interface SpanRow {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  kind: DevSpan["kind"]
  startTime: number
  endTime: number
  status: DevSpan["status"]
  attributes: Record<string, unknown>
  events: Array<{ name: string; time: number }>
}

const TRACE = /^[0-9a-f]{32}$/

/** The trace id of an `api/spans` call; a missing or malformed one throws, which answers 400. */
export function traceOf(args: unknown): string {
  const trace = typeof args === "object" && args !== null ? (args as { trace?: unknown }).trace : undefined
  if (trace === undefined || trace === null || trace === "") throw new Error("The trace query parameter is missing")
  if (typeof trace !== "string" || !TRACE.test(trace))
    throw new Error("The trace query parameter must be a 32-character hex trace id")
  return trace
}

export function spansAnswer(spans: readonly DevSpan[], redactor: Redactor): SpanRow[] {
  return spans.map((span) => ({
    traceId: span.traceId,
    spanId: span.spanId,
    ...(span.parentSpanId === undefined ? {} : { parentSpanId: span.parentSpanId }),
    name: span.name,
    kind: span.kind,
    startTime: span.startTime,
    endTime: span.endTime,
    status: span.status,
    attributes: Object.fromEntries(
      Object.entries(span.attributes).map(([key, value]) => [key, redactor.test(key) ? REDACTED : value]),
    ),
    events: span.events.map(({ name, time }) => ({ name, time })),
  }))
}
