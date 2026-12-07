import { expect, test } from "bun:test"
import { formatJson, formatPretty } from "./format.ts"
import { useColor } from "./index.ts"
import type { LogRecord } from "./logger.ts"

const TIME = Date.UTC(2026, 9, 25, 9, 0, 0)
const record = (part: Partial<LogRecord>): LogRecord => ({ time: TIME, level: "info", msg: "m", bindings: {}, ...part })

test("JSON keys are in this order: time, level, msg, name, reqId, traceId, spanId, bindings, fields, err", () => {
  const line = formatJson(
    record({
      level: "warn",
      msg: "hello",
      bindings: { other: 1, spanId: "s", name: "hamur", traceId: "t", reqId: "r" },
      fields: { route: "/x", time: "forged", level: "forged", msg: "forged" },
      err: "boom",
    }),
  )
  expect(Object.keys(JSON.parse(line))).toEqual([
    "time",
    "level",
    "msg",
    "name",
    "reqId",
    "traceId",
    "spanId",
    "other",
    "route",
    "_time",
    "_level",
    "_msg",
    "err",
  ])
  expect(JSON.parse(line)).toMatchObject({
    time: "2026-10-25T09:00:00.000Z",
    level: "warn",
    msg: "hello",
    _time: "forged",
    _level: "forged",
    _msg: "forged",
    err: "boom",
  })
})

test("an Error serialises to type, message, stack, status, data and one level of cause", () => {
  const root = new Error("root", { cause: new Error("deeper") })
  const error = Object.assign(new RangeError("outer", { cause: root }), { status: 502, data: { upstream: "a" } })
  const { err } = JSON.parse(formatJson(record({ err: error })))
  expect(Object.keys(err)).toEqual(["type", "message", "stack", "status", "data", "cause"])
  expect(err).toMatchObject({
    type: "RangeError",
    message: "outer",
    status: 502,
    data: { upstream: "a" },
    cause: { type: "Error", message: "root" },
  })
  expect(err.stack).toContain("outer")
  expect(err.cause).not.toHaveProperty("cause")
})

test("bigint, Date, functions, symbols, a cycle, depth 7 and a long string are written as the JSON record rules say", () => {
  const cyclic: Record<string, unknown> = { a: 1 }
  cyclic.self = cyclic
  let deep: Record<string, unknown> = {}
  const top = deep
  for (let i = 0; i < 7; i++) deep = deep.x = {} as Record<string, unknown>
  const long = "a".repeat(10000)
  const fields = {
    big: 12345678901234567890n,
    at: new Date(TIME),
    fn: () => 1,
    sym: Symbol("s"),
    cyclic,
    top,
    long,
    list: [1, () => 2],
  }
  const out = JSON.parse(formatJson(record({ fields })))
  expect(out.big).toBe("12345678901234567890")
  expect(out.at).toBe("2026-10-25T09:00:00.000Z")
  expect(out).not.toHaveProperty("fn")
  expect(out).not.toHaveProperty("sym")
  expect(out.cyclic).toEqual({ a: 1, self: "[circular]" })
  expect(out.top).toEqual({ x: { x: { x: { x: { x: { x: "[depth]" } } } } } })
  expect(out.long).toBe(`${"a".repeat(8192)}…[+1808]`)
  expect(out.list).toEqual([1, null])
})

test("one record is one line", () => {
  const line = formatJson(record({ msg: "a\nb", fields: { text: "c\r\nd" }, err: new Error("e\nf") }))
  expect(line).not.toContain("\n")
  expect(line).not.toContain("\r")
})

test("pretty: [name] msg, fields as key=value, the stack on the next lines", () => {
  expect(formatPretty(record({ msg: `Unknown config key "x"`, bindings: { name: "hamur" } }))).toBe(
    `[hamur] Unknown config key "x"`,
  )
  expect(formatPretty(record({ msg: "no name" }))).toBe("no name")
  expect(
    formatPretty(
      record({
        msg: "w",
        bindings: { name: "mod", reqId: "r" },
        fields: { k: 1, s: "two words", eq: "a=b", bare: "plain", o: { a: [1] } },
      }),
    ),
  ).toBe(`[mod] w k=1 s="two words" eq="a=b" bare=plain o={"a":[1]}`)
  const error = new Error("boom")
  const lines = formatPretty(record({ level: "error", msg: "failed", bindings: { name: "hamur" }, err: error })).split(
    "\n",
  )
  expect(lines[0]).toBe("[hamur] failed")
  expect(lines[1]).toMatch(/^\s+at /)
})

test("pretty colours warn yellow, error red, debug dim, info not at all", () => {
  expect(formatPretty(record({ level: "warn", msg: "w" }), true)).toBe("\x1b[33mw\x1b[39m")
  expect(formatPretty(record({ level: "error", msg: "e" }), true)).toBe("\x1b[31me\x1b[39m")
  expect(formatPretty(record({ level: "debug", msg: "d" }), true)).toBe("\x1b[2md\x1b[22m")
  expect(formatPretty(record({ level: "info", msg: "i" }), true)).toBe("i")
  expect(formatPretty(record({ level: "warn", msg: "w" }))).toBe("w")
})

test("colour: off under NODE_ENV=test, then FORCE_COLOR, a non-empty NO_COLOR, TERM=dumb, else the TTY", () => {
  expect(useColor(true, {})).toBe(true)
  expect(useColor(true, { NO_COLOR: "1" })).toBe(false)
  expect(useColor(true, { NO_COLOR: "" })).toBe(true)
  expect(useColor(true, { TERM: "dumb" })).toBe(false)
  expect(useColor(false, {})).toBe(false)
  expect(useColor(undefined, {})).toBe(false)
  expect(useColor(false, { FORCE_COLOR: "1" })).toBe(true)
  expect(useColor(false, { FORCE_COLOR: "1", NO_COLOR: "1" })).toBe(true)
  expect(useColor(true, { FORCE_COLOR: "0" })).toBe(false)
  expect(useColor(true, { FORCE_COLOR: "false" })).toBe(false)
  expect(useColor(true, { FORCE_COLOR: "" })).toBe(true)
  expect(useColor(true, { NODE_ENV: "test", FORCE_COLOR: "1" })).toBe(false)
})
