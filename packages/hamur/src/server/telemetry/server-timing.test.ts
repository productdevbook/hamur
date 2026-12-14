import { DiagnosticError, diagnostic } from "../../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import { createEvent } from "../event.ts"
import {
  addServerTiming,
  MAX_TIMING_ENTRIES,
  resolveServerTiming,
  serverTimingValue,
  setServerTiming,
  startServerTiming,
} from "./server-timing.ts"

const eventOf = (on: boolean) => {
  const event = createEvent(new Request("http://localhost/"))
  if (on) startServerTiming(event)
  return event
}

test("setServerTiming formats one decimal and a quoted, escaped description", () => {
  const event = eventOf(true)
  setServerTiming(event, "db", 3.14159, 'users "x"')
  setServerTiming(event, "a_b-1", 2, "back\\slash")
  setServerTiming(event, "plain", 0.04)
  setServerTiming(event, "line", 1, "a\r\nb")
  expect(serverTimingValue(event, null)).toBe(
    'db;dur=3.1;desc="users \\"x\\"", a_b-1;dur=2.0;desc="back\\\\slash", plain;dur=0.0, line;dur=1.0;desc="a??b"',
  )
})

test("a bad name or duration throws a TypeError; the 21st entry is dropped; Hamur's own entries are not capped", () => {
  const event = eventOf(true)
  for (const name of ["bad name", "", "x".repeat(33), "a;b", "é"])
    expect(() => setServerTiming(event, name, 1)).toThrow(DiagnosticError)
  expect(() => setServerTiming(event, "x", Number.NaN)).toThrow(DiagnosticError)
  for (let i = 0; i < MAX_TIMING_ENTRIES + 1; i++) setServerTiming(event, `e${i}`, i)
  addServerTiming(event, "total", 5)
  const names = serverTimingValue(event, null)!
    .split(", ")
    .map((entry) => entry.split(";")[0])
  expect(names).toEqual([...Array.from({ length: 20 }, (_, i) => `e${i}`), "total"])
})

test("with the feature off the call does nothing, not even the name check", () => {
  const event = eventOf(false)
  setServerTiming(event, "db", 1)
  setServerTiming(event, "bad name", 1)
  expect(serverTimingValue(event, null)).toBeUndefined()
})

test("an existing value is kept first; cache entries carry no duration", () => {
  const event = eventOf(true)
  addServerTiming(event, "cache", undefined, "hit")
  expect(serverTimingValue(event, "edge;dur=1")).toBe('edge;dur=1, cache;desc="hit"')
})

test("HAMUR_SERVER_TIMING 1/true on, 0/false off, anything else keeps the config", () => {
  expect(resolveServerTiming(false, "1")).toBe(true)
  expect(resolveServerTiming(undefined, " TRUE ")).toBe(true)
  expect(resolveServerTiming(true, "0")).toBe(false)
  expect(resolveServerTiming(true, "false")).toBe(false)
  expect(resolveServerTiming(true, "yes")).toBe(true)
  expect(resolveServerTiming(undefined, undefined)).toBe(false)
})

test("a bad name or duration carries its code", () => {
  const event = eventOf(true)
  expect(() => setServerTiming(event, "bad name", 1)).toThrow(
    diagnostic("HAMUR_E2422", 'setServerTiming: name must match /^[A-Za-z0-9_-]{1,32}$/ (got "bad name")'),
  )
  expect(() => setServerTiming(event, "x", Number.NaN)).toThrow(
    diagnostic("HAMUR_E2423", "setServerTiming: duration must be a finite number of ms (got NaN)"),
  )
})
