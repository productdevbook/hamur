import type { ReadonlySpan, SpanExporter } from "../server/telemetry/trace.ts"

/** The runner keeps this many server spans, the newest. */
export const SPAN_RING = 1000

export interface SpanRing {
  add(spans: ReadonlySpan[]): void
  /** The spans of one trace, oldest start first. */
  byTrace(traceId: string): ReadonlySpan[]
}

export function createSpanRing(size = SPAN_RING): SpanRing {
  const kept: ReadonlySpan[] = []
  return {
    add(spans) {
      kept.push(...spans)
      if (kept.length > size) kept.splice(0, kept.length - size)
    },
    byTrace: (traceId) => kept.filter((span) => span.traceId === traceId).sort((a, b) => a.startTime - b.startTime),
  }
}

/** The exporter the dev SSR process adds to the tracer: it hands each batch to `post`. */
export function postingExporter(post: (spans: ReadonlySpan[]) => void): SpanExporter {
  return {
    async export(spans) {
      post(spans)
    },
  }
}
