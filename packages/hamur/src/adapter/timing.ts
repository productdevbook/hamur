import { setTiming, type TimingKind, type TimingSink } from "../app/timing.ts"
import type { $Fetch, FetchOptions } from "../shared/fetch.ts"

/** The track of Chrome's Performance panel the marks go on. */
export const TRACK = "Hamur"

const PREFIX: Record<TimingKind, string> = {
  plugin: "hamur:plugin:",
  hook: "hamur:hook:",
  middleware: "hamur:middleware:",
  loader: "hamur:loader:",
  read: "hamur:read:",
  navigation: "hamur:navigation",
}

const COLOR: Record<TimingKind, string> = {
  plugin: "tertiary",
  hook: "secondary",
  middleware: "primary-light",
  loader: "primary",
  read: "primary",
  navigation: "primary-dark",
}

/** `hamur:navigation` carries the route in `detail.hamur.name`; every other mark ends its name with it. */
export function markName(kind: TimingKind, name: string): string {
  return kind === "navigation" ? PREFIX.navigation : `${PREFIX[kind]}${name}`
}

export type MarkListener = (entry: PerformanceMeasure) => void

const listeners = new Set<MarkListener>()

/** Calls `fn` with each mark written from now on; returns the function that stops it. */
export function onMark(fn: MarkListener): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** The `hamur:*` measures the page holds. */
export function marks(): PerformanceEntry[] {
  return performance.getEntriesByType("measure").filter((entry) => entry.name.startsWith("hamur:"))
}

function randomHex(bytes: number): string {
  const buffer = new Uint8Array(bytes)
  do crypto.getRandomValues(buffer)
  while (buffer.every((byte) => byte === 0))
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

function newTrace(): { trace: string; span: string; traceparent: string } {
  const trace = randomHex(16)
  const span = randomHex(8)
  return { trace, span, traceparent: `00-${trace}-${span}-01` }
}

function write(kind: TimingKind, name: string, start: number, extra?: Record<string, unknown>): void {
  const end = performance.now()
  const properties: Array<[string, string]> = [["name", name]]
  for (const [key, value] of Object.entries(extra ?? {})) properties.push([key, String(value)])
  const entry = performance.measure(markName(kind, name), {
    start,
    end,
    detail: {
      devtools: { dataType: "track-entry", track: TRACK, color: COLOR[kind], properties },
      hamur: { kind, name, ...extra },
    },
  })
  for (const listener of [...listeners]) listener(entry)
}

function settle<T>(work: () => T, finish: () => void): T {
  let result: T
  try {
    result = work()
  } catch (error) {
    finish()
    throw error
  }
  if (result instanceof Promise) result.then(finish, finish)
  else finish()
  return result
}

const sameOrigin = (input: string): boolean => {
  try {
    return new URL(input, location.href).origin === location.origin
  } catch {
    return false
  }
}

function traced(fetch: $Fetch, traceparent: string): $Fetch {
  const withTrace = (input: string, options?: FetchOptions): FetchOptions | undefined => {
    if (!sameOrigin(input)) return options
    const headers: Record<string, string> = Object.fromEntries(new Headers(options?.headers))
    headers.traceparent ??= traceparent
    return { ...options, headers }
  }
  const call = (input: string, options?: FetchOptions) => fetch(input, withTrace(input, options))
  const raw = (input: string, options?: FetchOptions) => fetch.raw(input, withTrace(input, options))
  const stream = (input: string, options?: FetchOptions) => fetch.stream(input, withTrace(input, options))
  return Object.assign(call, fetch, { raw, stream }) as $Fetch
}

export function createTiming(): TimingSink {
  /** What the measure of each running read names, by the `traceparent` it was given. */
  const reading = new Map<string, { trace: string; span: string }>()
  return {
    measure(kind, name, work, detail) {
      const start = performance.now()
      return settle(work, () => write(kind, name, start, detail))
    },
    ended(kind, name, start, detail) {
      write(kind, name, start, detail)
    },
    loader(name, fetch, work) {
      const { trace, span, traceparent } = newTrace()
      const start = performance.now()
      return settle(
        () => work(traced(fetch, traceparent)),
        () => write("loader", name, start, { trace, span }),
      )
    },
    read(name, level, sends, work) {
      const { traceparent, ...ids }: Partial<ReturnType<typeof newTrace>> = sends ? newTrace() : {}
      if (traceparent !== undefined) reading.set(traceparent, ids as { trace: string; span: string })
      const start = performance.now()
      return settle(
        () => work(traceparent),
        () => {
          if (traceparent !== undefined) reading.delete(traceparent)
          write("read", name, start, { level, ...ids })
        },
      )
    },
    resent(traceparent, trace, span) {
      const ids = reading.get(traceparent)
      if (ids) Object.assign(ids, { trace, span })
    },
  }
}

/** Turns the marks on for this page; the generated dev client entry calls it when `devServer.timing` is on. */
export function installTiming(): void {
  setTiming(createTiming())
}
