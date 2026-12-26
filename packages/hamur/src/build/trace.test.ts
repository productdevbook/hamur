import { expect, test } from "bun:test"
import pkg from "../../package.json" with { type: "json" }
import { phasesOf } from "./phases.ts"
import { createTrace, timedPlugins, traceFile } from "./trace.ts"

function clock(...readings: number[]) {
  let index = 0
  return () => {
    if (index >= readings.length) throw new Error("the clock was read more often than the test expects")
    return readings[index++]!
  }
}

test("a sync step ends when run returns and gives its value back", () => {
  const trace = createTrace(clock(1.5, 4.25, 10))
  expect(trace.step("scan/env", () => 7, { files: 2 })).toBe(7)
  expect(trace.events()).toEqual([
    { name: "scan/env", cat: "step", ph: "X", ts: 1500, dur: 2750, pid: 1, tid: 1, args: { files: 2 } },
  ])
})

test("an async step ends when its promise settles and returns that same promise", async () => {
  const trace = createTrace(clock(2, 9, 20))
  let resolve!: (value: string) => void
  const pending = new Promise<string>((done) => (resolve = done))
  const returned = trace.step("client", () => pending)
  expect(returned).toBe(pending)
  resolve("built")
  expect(await returned).toBe("built")
  expect(trace.events()).toEqual([
    { name: "client", cat: "phase", ph: "X", ts: 2000, dur: 7000, pid: 1, tid: 1, args: {} },
  ])
})

test("a throwing run and a rejected promise end the step with failed: true and pass the error on", async () => {
  const trace = createTrace(clock(0, 1, 2, 5, 10))
  expect(() =>
    trace.step("licenses", () => {
      throw new Error("no license")
    }),
  ).toThrow("no license")
  await expect(trace.step("client/bun-build", () => Promise.reject(new Error("broken page")))).rejects.toThrow(
    "broken page",
  )
  const [licenses, bun] = trace.events()
  expect(licenses).toMatchObject({ name: "licenses", ts: 0, dur: 1000, args: { failed: true } })
  expect(bun).toMatchObject({ name: "client/bun-build", cat: "bun", ts: 2000, dur: 3000, args: { failed: true } })
})

test("nested steps lie inside their parent, sorted by start and then by the longer first", async () => {
  const trace = createTrace(clock(1, 2, 3, 4, 5, 6, 100))
  await trace.step("server", async () => {
    await trace.step("server/bun-build", async () => {})
    await trace.step("server/trace-externals", async () => {}, { packages: 3 })
  })
  const events = trace.events()
  expect(events.map(({ name, cat, ts, dur }) => [name, cat, ts, dur])).toEqual([
    ["server", "phase", 1000, 5000],
    ["server/bun-build", "bun", 2000, 1000],
    ["server/trace-externals", "step", 4000, 1000],
  ])
})

test("the Bun builds of the trim phase are bun steps too", async () => {
  const trace = createTrace(clock(1, 2, 3, 4, 5))
  await trace.step("trim/bun-build", async () => {})
  await trace.step("trim/bun-build-native", async () => {})
  expect(trace.events().map(({ cat }) => cat)).toEqual(["bun", "bun"])
})

test("add records a phase that did not run with dur 0, and phasesOf reads the phases in their order", () => {
  const trace = createTrace(clock(50, 50))
  trace.add("output", 30.04, 41.26)
  trace.add("cache", 12.34, 12.34)
  trace.add("hook:build:before", 13, 14, { handlers: 2 })
  trace.add("scan", 0.25, 12.3)
  const events = trace.events()
  expect(events.find((event) => event.name === "cache")).toMatchObject({ cat: "phase", ts: 12340, dur: 0 })
  expect(events.find((event) => event.name === "hook:build:before")).toMatchObject({ cat: "hook", ts: 13000 })
  const phases = phasesOf(trace)
  expect(Object.keys(phases)).toEqual(["scan", "cache", "output"])
  expect(phases.cache).toEqual({ start: 12.3, ms: 0 })
  expect(phases.output).toEqual({ start: 30, ms: 11.2 })
})

test("plugin sums the callbacks per build, plugin and kind into the open bun step of that build", async () => {
  const trace = createTrace(clock(0, 1, 2, 3, 10))
  await trace.step("client/bun-build", async () => {
    trace.plugin("client", "hamur-imports", "onResolve", 0.25)
    trace.plugin("client", "hamur-imports", "onResolve", 0.5)
    trace.plugin("client", "hamur-transforms", "onLoad", 2.04)
    trace.plugin("server", "hamur-imports", "onResolve", 9)
  })
  await trace.step("server/bun-build", async () => {
    trace.plugin("server", "hamur-imports", "onLoad", 1.26)
  })
  const [client, server] = trace.events()
  expect(client!.args.plugins).toEqual({
    "hamur-imports": { onResolve: [2, 0.8] },
    "hamur-transforms": { onLoad: [1, 2] },
  })
  expect(server!.args.plugins).toEqual({ "hamur-imports": { onLoad: [1, 1.3] } })
})

test("traceFile writes the object form: the process name, the sorted events in whole microseconds and otherData", () => {
  const trace = createTrace(clock(5))
  trace.add("scan/pages", 0.3910204, 113.8979, { pages: 3, routes: 4 })
  trace.add("scan", 0.0842134, 2180.4962)
  const file = JSON.parse(traceFile(trace, { command: "build", preset: "bun", cache: "miss" }))
  expect(file).toEqual({
    traceEvents: [
      { name: "process_name", ph: "M", pid: 1, tid: 1, args: { name: "hamur build" } },
      { name: "scan", cat: "phase", ph: "X", ts: 84, dur: 2180412, pid: 1, tid: 1, args: {} },
      {
        name: "scan/pages",
        cat: "step",
        ph: "X",
        ts: 391,
        dur: 113507,
        pid: 1,
        tid: 1,
        args: { pages: 3, routes: 4 },
      },
    ],
    displayTimeUnit: "ms",
    otherData: {
      hamur: pkg.version,
      bun: `${Bun.version}+${Bun.revision}`,
      command: "build",
      preset: "bun",
      cache: "miss",
    },
  })
  for (const event of file.traceEvents.slice(1)) {
    expect(Number.isInteger(event.ts)).toBe(true)
    expect(Number.isInteger(event.dur)).toBe(true)
  }
})

test("timedPlugins times a sync onResolve without making it async, and an async onLoad to its settling", async () => {
  const trace = createTrace(clock(0, 1, 2))
  const registered: { onResolve?: (args: unknown) => unknown; onLoad?: (args: unknown) => unknown } = {}
  const builder = {
    onResolve(_constraints: unknown, callback: (args: unknown) => unknown) {
      registered.onResolve = callback
      return builder
    },
    onLoad(_constraints: unknown, callback: (args: unknown) => unknown) {
      registered.onLoad = callback
      return builder
    },
  }
  const [plugin] = timedPlugins(trace, "client", [
    {
      name: "probe",
      setup(build) {
        build
          .onResolve({ filter: /x/ }, () => ({ path: "/x" }))
          .onLoad({ filter: /x/ }, async () => ({ contents: "", loader: "js" }))
      },
    },
  ])
  await trace.step("client/bun-build", async () => {
    await plugin!.setup(builder as unknown as Bun.PluginBuilder)
    expect(registered.onResolve!({})).toEqual({ path: "/x" })
    const loaded = registered.onLoad!({})
    expect(loaded).toBeInstanceOf(Promise)
    await loaded
  })
  const plugins = trace.events()[0]!.args.plugins as Record<string, Record<string, [number, number]>>
  expect(plugins.probe!.onResolve![0]).toBe(1)
  expect(plugins.probe!.onLoad![0]).toBe(1)
})

test("timedPlugins keeps the name a plugin class gives through a getter", () => {
  class Named {
    get name() {
      return "classy"
    }
    setup() {}
  }
  const plugin: Bun.BunPlugin = new Named()
  expect(
    timedPlugins(
      createTrace(() => 0),
      "server",
      [plugin],
    )[0]!.name,
  ).toBe("classy")
})
