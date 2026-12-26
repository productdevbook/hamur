import type { BunPlugin, OnLoadCallback, OnResolveCallback, PluginBuilder, PluginConstraints } from "bun"
import pkg from "../../package.json" with { type: "json" }
import { BUILD_PHASES } from "./phases.ts"

export type TraceArgs = Record<string, string | number | boolean | Record<string, unknown>>
export type TraceCategory = "phase" | "step" | "hook" | "bun"
export type TracedBuild = "client" | "server"
export type PluginKind = "onLoad" | "onResolve"

/** One complete event of Chrome's trace event format: `ts` and `dur` in whole microseconds of `performance.now()`. */
export interface TraceEvent {
  name: string
  cat: TraceCategory
  ph: "X"
  ts: number
  dur: number
  pid: 1
  tid: 1
  args: TraceArgs
}

export interface BuildTrace {
  /** Runs `run` as the step `name`; a promise ends the step when it settles and is returned as it is. A throw ends it with `failed: true`. */
  step<T>(name: string, run: () => T, args?: TraceArgs): T
  /** A step measured elsewhere: two `performance.now()` readings. */
  add(name: string, start: number, end: number, args?: TraceArgs, cat?: TraceCategory): void
  /** One plugin callback's wall time, summed per build, plugin and kind; only `--trace` calls it. */
  plugin(build: TracedBuild, plugin: string, kind: PluginKind, ms: number): void
  events(): TraceEvent[]
}

export interface TraceMeta {
  command: "build" | "generate"
  preset: string
  cache: "off" | "miss" | "hit"
}

interface Span {
  name: string
  cat: TraceCategory
  start: number
  end?: number
  args: TraceArgs
  plugins?: Map<string, Partial<Record<PluginKind, [number, number]>>>
}

const BUN_STEPS = new Set([
  "client/bun-build",
  "server/bun-build",
  "server/bun-build-native",
  "server/edge",
  "trim/bun-build",
  "trim/bun-build-native",
])

function categoryOf(name: string): TraceCategory {
  if ((BUILD_PHASES as readonly string[]).includes(name)) return "phase"
  if (name.startsWith("hook:")) return "hook"
  return BUN_STEPS.has(name) ? "bun" : "step"
}

const micros = (ms: number) => Math.round(ms * 1000)
const tenth = (value: number) => Math.round(value * 10) / 10

function pluginArgs(plugins: NonNullable<Span["plugins"]>): Record<string, unknown> {
  const out: Record<string, Partial<Record<PluginKind, [number, number]>>> = {}
  for (const [name, kinds] of plugins) {
    const entry: Partial<Record<PluginKind, [number, number]>> = {}
    for (const kind of ["onLoad", "onResolve"] as const) {
      const sum = kinds[kind]
      if (sum) entry[kind] = [sum[0], tenth(sum[1])]
    }
    out[name] = entry
  }
  return out
}

/** The `onResolve` and `onLoad` calls of every plugin of one `Bun.build`. */
function crossingsOf(plugins: NonNullable<Span["plugins"]>): Record<PluginKind, number> {
  const out: Record<PluginKind, number> = { onResolve: 0, onLoad: 0 }
  for (const kinds of plugins.values())
    for (const kind of ["onLoad", "onResolve"] as const) out[kind] += kinds[kind]?.[0] ?? 0
  return out
}

export function createTrace(now: () => number = () => performance.now()): BuildTrace {
  const spans: Span[] = []
  const building = new Map<TracedBuild, Span>()
  const record = (span: Span) => {
    spans.push(span)
    if (span.cat === "bun") building.set(span.name.startsWith("client/") ? "client" : "server", span)
    return span
  }
  const close = (span: Span, failed: boolean) => {
    span.end = now()
    if (failed) span.args.failed = true
  }
  return {
    step<T>(name: string, run: () => T, args: TraceArgs = {}): T {
      const span = record({ name, cat: categoryOf(name), start: now(), args })
      let result: T
      try {
        result = run()
      } catch (error) {
        close(span, true)
        throw error
      }
      if (result instanceof Promise)
        result.then(
          () => close(span, false),
          () => close(span, true),
        )
      else close(span, false)
      return result
    },
    add(name, start, end, args = {}, cat = categoryOf(name)) {
      record({ name, cat, start, end, args })
    },
    plugin(build, plugin, kind, ms) {
      const span = building.get(build)
      if (!span) return
      span.plugins ??= new Map()
      const kinds = span.plugins.get(plugin) ?? {}
      const sum = (kinds[kind] ??= [0, 0])
      sum[0]++
      sum[1] += ms
      span.plugins.set(plugin, kinds)
    },
    events() {
      const at = now()
      return spans
        .map((span): TraceEvent => {
          const ts = micros(span.start)
          return {
            name: span.name,
            cat: span.cat,
            ph: "X",
            ts,
            dur: micros(span.end ?? at) - ts,
            pid: 1,
            tid: 1,
            args: span.plugins
              ? { ...span.args, plugins: pluginArgs(span.plugins), crossings: crossingsOf(span.plugins) }
              : span.args,
          }
        })
        .sort((a, b) => a.ts - b.ts || b.dur - a.dur)
    },
  }
}

/** `<outputDir>/trace.json`: the trace in the JSON object form of Chrome's trace event format. */
export function traceFile(trace: BuildTrace, meta: TraceMeta): string {
  return `${JSON.stringify({
    traceEvents: [
      { name: "process_name", ph: "M", pid: 1, tid: 1, args: { name: `hamur ${meta.command}` } },
      ...trace.events(),
    ],
    displayTimeUnit: "ms",
    otherData: {
      hamur: pkg.version,
      bun: `${Bun.version}+${Bun.revision}`,
      command: meta.command,
      preset: meta.preset,
      cache: meta.cache,
    },
  })}\n`
}

const timing = new WeakSet<BuildTrace>()

/** `--trace`: from now on `runBuild` times every plugin callback of the client and server builds. */
export function timePlugins(trace: BuildTrace): void {
  timing.add(trace)
}

export function timesPlugins(trace: BuildTrace): boolean {
  return timing.has(trace)
}

function timed<A, R>(
  trace: BuildTrace,
  build: TracedBuild,
  plugin: string,
  kind: PluginKind,
  callback: (args: A) => R,
) {
  return (args: A): R => {
    const start = performance.now()
    const done = () => trace.plugin(build, plugin, kind, performance.now() - start)
    let result: R
    try {
      result = callback(args)
    } catch (error) {
      done()
      throw error
    }
    // A sync callback stays sync: Bun runs an `onResolve` that returns a promise on a slower path.
    if (result instanceof Promise) return result.finally(done) as unknown as R
    done()
    return result
  }
}

/** Each plugin with its `onLoad` and `onResolve` callbacks timed into `trace` under `build`. */
export function timedPlugins(trace: BuildTrace, build: TracedBuild, plugins: BunPlugin[]): BunPlugin[] {
  return plugins.map((plugin): BunPlugin => ({
    ...plugin,
    name: plugin.name,
    setup(builder) {
      const proxy: PluginBuilder = new Proxy(builder, {
        get(target, key) {
          if (key === "onLoad")
            return (constraints: PluginConstraints, callback: OnLoadCallback) => {
              target.onLoad(constraints, timed(trace, build, plugin.name, "onLoad", callback))
              return proxy
            }
          if (key === "onResolve")
            return (constraints: PluginConstraints, callback: OnResolveCallback) => {
              target.onResolve(constraints, timed(trace, build, plugin.name, "onResolve", callback))
              return proxy
            }
          const value = Reflect.get(target, key)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      return plugin.setup(proxy)
    },
  }))
}
