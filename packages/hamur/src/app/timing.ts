/** `devServer.timing`: what the core's calls report to the dev client's marks; `navigation` covers a page start, a hydration and an adapter `update`. */
export type TimingKind = "plugin" | "hook" | "middleware" | "read" | "navigation"

/** The kinds that name no trace. */
type UntracedKind = Exclude<TimingKind, "read">

/** Set by `hamur/adapter/dev` only, so a production client holds no mark. */
export interface TimingSink {
  /** Runs `work` and measures it until it settles; gives `work`'s own result back. */
  measure<T>(kind: UntracedKind, name: string, work: () => T, detail?: Record<string, unknown>): T
  /** A measure of a span that ended now and began at `start` (`performance.now()`). */
  ended(kind: UntracedKind, name: string, start: number, detail?: Record<string, unknown>): void
  /** Runs a read of `level`; one that `sends` a request gets the `traceparent` for it, and the measure names the trace. */
  read<T>(name: string, level: string, sends: boolean, work: (traceparent?: string) => T): T
  /** The request that was to carry `traceparent` goes out with `trace` and `span`, which its measure names instead. */
  resent(traceparent: string, trace: string, span: string): void
}

let sink: TimingSink | undefined

export function setTiming(next: TimingSink | undefined): void {
  sink = next
}

export function timed<T>(kind: UntracedKind, name: string, work: () => T, detail?: Record<string, unknown>): T {
  return sink ? sink.measure(kind, name, work, detail) : work()
}

export function timedEnd(
  kind: UntracedKind,
  name: string,
  start: number | undefined,
  detail?: Record<string, unknown>,
): void {
  if (sink && start !== undefined) sink.ended(kind, name, start, detail)
}

export function timedRead<T>(name: string, level: string, sends: boolean, work: (traceparent?: string) => T): T {
  return sink ? sink.read(name, level, sends, work) : work()
}

export function timedResent(traceparent: string, trace: string, span: string): void {
  sink?.resent(traceparent, trace, span)
}
