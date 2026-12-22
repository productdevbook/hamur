import type { Logger } from "../../log/index.ts"
import { perOwner } from "../in-flight.ts"
import { isSelfTimed } from "./otlp.ts"
import type { ReadonlySpan, SpanAttributes, SpanExporter } from "./trace.ts"

export const MAX_QUEUED_SPANS = 2048
export const BATCH_SIZE = 512
export const FLUSH_INTERVAL = 5000
export const EXPORT_TIMEOUT = 10_000
const WARN_EVERY = 60_000

export interface BatchProcessorOptions {
  resource: SpanAttributes
  /** Hamur's own logger, for the queue-full and export warnings. */
  log: Logger
  /** ms between timed flushes; `false` on presets that flush after each request. */
  interval: number | false
  /** Runs the timer's creation and every export outside the request's async context. */
  detach?: <R>(fn: () => R) => R
}

export interface BatchProcessor {
  onEnd(span: ReadonlySpan): void
  flush(): Promise<void>
  close(): Promise<void>
  addExporter(exporter: SpanExporter): () => void
}

/** Ended spans wait here until a flush hands them to every exporter; spans held (queued or being exported) never exceed 2048. */
export function createBatchProcessor({
  resource,
  log,
  interval,
  detach = (fn) => fn(),
}: BatchProcessorOptions): BatchProcessor {
  const exporters = new Set<SpanExporter>()
  /** The exports a flush awaits: the process's, its own request's on Workers, where another request's export never settles in it. */
  const inFlightOf = perOwner(() => new Set<Promise<void>>())
  let queue: ReadonlySpan[] = []
  let held = 0
  let dropped = 0
  let droppedWarnedAt = -Infinity
  let failedWarnedAt = -Infinity
  let timer: ReturnType<typeof setInterval> | undefined

  function warnDropped(): void {
    const now = Date.now()
    if (now - droppedWarnedAt < WARN_EVERY) return
    droppedWarnedAt = now
    log.warn(`tracing: dropped ${dropped} spans (queue full)`)
    dropped = 0
  }

  function warnFailed(error: unknown): void {
    const now = Date.now()
    if (now - failedWarnedAt < WARN_EVERY) return
    failedWarnedAt = now
    log.warn(`tracing: span export failed: ${error instanceof Error ? error.message : String(error)}`)
  }

  async function exportTo(exporter: SpanExporter, spans: ReadonlySpan[]): Promise<void> {
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      if (isSelfTimed(exporter)) return await exporter.export(spans, resource)
      await Promise.race([
        exporter.export(spans, resource),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error(`export timed out after ${EXPORT_TIMEOUT} ms`)), EXPORT_TIMEOUT)
        }),
      ])
    } catch (error) {
      warnFailed(error)
    } finally {
      clearTimeout(timeout)
    }
  }

  function exportQueue(): Promise<void> | undefined {
    if (!queue.length) return undefined
    const spans = queue
    queue = []
    const inFlight = inFlightOf()
    const exported = detach(() => Promise.all([...exporters].map((exporter) => exportTo(exporter, spans)))).then(() => {
      held -= spans.length
      inFlight?.delete(exported)
    })
    inFlight?.add(exported)
    return exported
  }

  async function flush(): Promise<void> {
    const started = exportQueue()
    await Promise.all(inFlightOf() ?? (started ? [started] : []))
  }

  function startTimer(): void {
    if (interval === false || timer !== undefined) return
    timer = detach(() => setInterval(exportQueue, interval))
    ;(timer as { unref?: () => void }).unref?.()
  }

  return {
    onEnd(span) {
      if (!exporters.size) return
      if (held >= MAX_QUEUED_SPANS) {
        dropped++
        warnDropped()
        return
      }
      held++
      queue.push(span)
      if (queue.length >= BATCH_SIZE) exportQueue()
      else startTimer()
    },
    flush,
    async close() {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
      await flush()
      await Promise.all([...exporters].map((exporter) => Promise.resolve(exporter.shutdown?.()).catch(warnFailed)))
    },
    addExporter(exporter) {
      exporters.add(exporter)
      return () => void exporters.delete(exporter)
    },
  }
}
