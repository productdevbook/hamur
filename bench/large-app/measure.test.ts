import { expect, test } from "bun:test"
import {
  cpuMicros,
  exitCode,
  memoComparison,
  outputComparison,
  processGroup,
  rotated,
  routeCheck,
  rssKb,
  summaryOfTail,
} from "./measure.ts"

const STAT =
  "48213 (bun (dev) x) S 48200 48213 48100 0 -1 4194560 120345 0 12 0 1523 477 0 0 20 0 14 0 8192031 4531150848 98765 18446744073709551615 4194304 4195000 140737488 0 0 0 0 16781312 0 0 0 0 17 3 0 0 0 0 0"

const STATUS = `Name:\tbun
Umask:\t0022
State:\tS (sleeping)
VmPeak:\t 4424640 kB
VmSize:\t 4425000 kB
VmHWM:\t  412345 kB
VmRSS:\t  398712 kB
VmData:\t  905512 kB
Threads:\t14
`

test("cpuMicros adds utime and stime in microseconds, past a name that holds spaces and parentheses", () => {
  expect(cpuMicros(STAT)).toBe((1523 + 477) * 10_000)
})

test("processGroup reads the fifth field", () => {
  expect(processGroup(STAT)).toBe(48213)
})

test("rssKb reads the named field of the status text", () => {
  expect(rssKb(STATUS, "VmHWM")).toBe(412_345)
  expect(rssKb(STATUS, "VmRSS")).toBe(398_712)
})

test("rssKb throws when the field is missing", () => {
  expect(() => rssKb("Name:\tbun\n", "VmHWM")).toThrow("no VmHWM line")
})

test("rotated gives deep, data, api; then data, api, deep; then api, deep, data; and repeats", () => {
  const pages = ["deep", "data", "api"]
  expect(rotated(pages, 0)).toEqual(["deep", "data", "api"])
  expect(rotated(pages, 1)).toEqual(["data", "api", "deep"])
  expect(rotated(pages, 2)).toEqual(["api", "deep", "data"])
  expect(rotated(pages, 3)).toEqual(["deep", "data", "api"])
  expect(pages).toEqual(["deep", "data", "api"])
})

const routes = [
  { path: "/", marker: "LA:0001" },
  { path: "/s03/g1/42", marker: "LA:9f2c" },
  { path: "/api/s03/h001", marker: "LA:7777" },
]

const answer = (status: number, body: string) => ({ status, text: async () => body })

test("routeCheck names the first route that answered 500 and the run's exit code is 1", async () => {
  const check = await routeCheck(routes, async (path) =>
    path === "/s03/g1/42"
      ? answer(500, "boom")
      : answer(200, `<h1>${routes.find((r) => r.path === path)!.marker}</h1>`),
  )
  expect(check.line).toBe('GET /s03/g1/42 answered 500, not 200 with "LA:9f2c"')
  expect(check.failure).toBe(check.line)
  expect(check.answered).toBe(2)
  expect(exitCode([check])).toBe(1)
})

test("routeCheck fails a 200 without the marker", async () => {
  const check = await routeCheck(routes, async () => answer(200, "<h1>nothing</h1>"))
  expect(check.line).toBe('GET / answered 200, not 200 with "LA:0001"')
  expect(check.answered).toBe(0)
})

test("with every route 200 and its marker the line counts them and the exit code is 0, however slow the numbers are", async () => {
  const check = await routeCheck(routes, async (path) => answer(200, routes.find((r) => r.path === path)!.marker))
  expect(check.line).toBe("routes: 3 of 3 answered 200 with their marker")
  expect(check.failure).toBeUndefined()
  expect(exitCode([check, {}])).toBe(0)
})

test("routeCheck asks for at most 32 routes at a time", async () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ path: `/p${i}`, marker: `m${i}` }))
  let open = 0
  let peak = 0
  const check = await routeCheck(many, async (path) => {
    peak = Math.max(peak, ++open)
    await Bun.sleep(1)
    open--
    return answer(200, `m${path.slice(2)}`)
  })
  expect(check.answered).toBe(100)
  expect(peak).toBe(32)
})

test("outputComparison ignores report.json and trace.json, counts every file and names the first two that differ", () => {
  const first = new Map([
    ["report.json", "1"],
    ["trace.json", "1"],
    ["server/index.mjs", "a"],
    ["server/chunks/x.mjs.map", "a"],
    ["public/a.js", "a"],
    ["public/b.js", "a"],
  ])
  expect(outputComparison(first, new Map([...first, ["report.json", "2"], ["trace.json", "2"]]))).toEqual({
    line: "same output in another directory: 6 files, identical except report.json and trace.json",
  })
  const line = "same output in another directory: 3 of 7 files differ (public/c.js, server/chunks/x.mjs.map, … 1 more)"
  expect(
    outputComparison(
      first,
      new Map([...first, ["server/index.mjs", "b"], ["server/chunks/x.mjs.map", "b"], ["public/c.js", "a"]]),
    ),
  ).toEqual({ line, failure: line })
})

test("memoComparison says an edit build with the memo matches a --force build, or names what differs", () => {
  const forced = new Map([
    ["report.json", "1"],
    ["trace.json", "1"],
    ["public/_hamur/a.js", "a"],
    ["public/_hamur/a.js.br", "a"],
  ])
  expect(memoComparison(new Map([...forced, ["report.json", "2"]]), forced)).toEqual({
    line: "memo output: identical to a --force build (4 files)",
  })
  const line = "memo output: 1 of 4 files differ from a --force build (public/_hamur/a.js.br)"
  expect(memoComparison(new Map([...forced, ["public/_hamur/a.js.br", "b"]]), forced)).toEqual({ line, failure: line })
})

test("summaryOfTail parses the phases and cache keys that end a report and refuses a tail without them", () => {
  const tail = [
    '  "x": "a\\n  \\"phases\\": ",',
    '  "phases": {',
    '    "scan": { "start": 0, "ms": 1 }',
    "  },",
    '  "cache": "miss"',
    "}",
    "",
  ].join("\n")
  expect(summaryOfTail(tail)).toEqual({ phases: { scan: { start: 0, ms: 1 } }, cache: "miss" })
  expect(() => summaryOfTail('  "cache": "miss"\n}\n')).toThrow("no top-level phases key")
})
