import { expect, test } from "bun:test"
import { formatTraceparent, parseTraceparent, parseTracestate } from "./traceparent.ts"

const TRACE = "4bf92f3577b34da6a3ce929d0e0e4736"
const PARENT = "00f067aa0ba902b7"

test("a valid version 00 traceparent is read with its sampled flag", () => {
  expect(parseTraceparent(`00-${TRACE}-${PARENT}-01`)).toEqual({ traceId: TRACE, parentId: PARENT, sampled: true })
  expect(parseTraceparent(`00-${TRACE}-${PARENT}-00`)).toEqual({ traceId: TRACE, parentId: PARENT, sampled: false })
  expect(parseTraceparent(`00-${TRACE}-${PARENT}-03`)?.sampled).toBe(true)
})

test("upper case, all-zero ids, version ff, a short field and an extra field under 00 are rejected", () => {
  const rejected = [
    `00-${TRACE.toUpperCase()}-${PARENT}-01`,
    `00-${TRACE}-${PARENT.toUpperCase()}-01`,
    `00-${"0".repeat(32)}-${PARENT}-01`,
    `00-${TRACE}-${"0".repeat(16)}-01`,
    `ff-${TRACE}-${PARENT}-01`,
    `00-${TRACE.slice(1)}-${PARENT}-01`,
    `00-${TRACE}-${PARENT.slice(1)}-01`,
    `00-${TRACE}-${PARENT}-1`,
    `00-${TRACE}-${PARENT}-01-`,
    `00-${TRACE}-${PARENT}-01x`,
    "",
    "garbage",
  ]
  expect(`00-${TRACE}-${PARENT}-01-`).toHaveLength(56)
  for (const value of rejected) expect([value, parseTraceparent(value)]).toEqual([value, undefined])
  expect(parseTraceparent(null)).toBeUndefined()
})

test("a higher version is read from its first four fields, also with an extra field", () => {
  expect(parseTraceparent(`01-${TRACE}-${PARENT}-01-what-the-future-holds`)).toEqual({
    traceId: TRACE,
    parentId: PARENT,
    sampled: true,
  })
  expect(parseTraceparent(`cc-${TRACE}-${PARENT}-00`)).toEqual({ traceId: TRACE, parentId: PARENT, sampled: false })
  expect(parseTraceparent(`01-${TRACE}-${PARENT}-01x`)).toBeUndefined()
})

test("tracestate is kept as received up to 32 members and 512 characters, else dropped", () => {
  const members = (n: number) => Array.from({ length: n }, (_, i) => `k${i}=v`).join(",")
  expect(parseTracestate("rojo=00f067aa0ba902b7,congo=t61rcWkgMzE")).toBe("rojo=00f067aa0ba902b7,congo=t61rcWkgMzE")
  expect(parseTracestate(members(32))).toBe(members(32))
  expect(parseTracestate(members(33))).toBeUndefined()
  const long = `a=${"x".repeat(510)}`
  expect(long).toHaveLength(512)
  expect(parseTracestate(long)).toBe(long)
  expect(parseTracestate(`${long}x`)).toBeUndefined()
  expect(parseTracestate(null)).toBeUndefined()
})

test("formatTraceparent writes version 00 with flag 01 or 00", () => {
  expect(formatTraceparent(TRACE, PARENT, true)).toBe(`00-${TRACE}-${PARENT}-01`)
  expect(formatTraceparent(TRACE, PARENT, false)).toBe(`00-${TRACE}-${PARENT}-00`)
})
