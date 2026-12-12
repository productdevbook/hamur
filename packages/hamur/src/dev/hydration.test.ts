import { expect, test } from "bun:test"
import type { WireLogRecord } from "../log/wire.ts"
import { hydrationMessage } from "../shared/hydration.ts"
import { createHydrationPrinter } from "./hydration.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

test("hydrationMessage accepts the HydrationMismatch shape and drops anything else", () => {
  expect(
    hydrationMessage({
      type: "hydration",
      component: "Clock",
      path: "#__hamur > p",
      server: "<p>1</p>",
      client: "<p>2</p>",
      route: "clock",
    }),
  ).toEqual({ component: "Clock", path: "#__hamur > p", server: "<p>1</p>", client: "<p>2</p>", route: "clock" })
  for (const bad of [
    null,
    "x",
    1,
    [],
    {},
    { component: "C", path: "p", server: "a" },
    { component: 1, path: "p", server: "a", client: "b" },
    { component: "C", path: "p", server: "a", client: "b", file: 1 },
    { component: "C", path: "p", server: "a", client: "b", route: {} },
  ]) {
    expect(hydrationMessage(bad)).toBeUndefined()
  }
})

test("the runner prints each component, path and route once, as [hamur] with the route in parentheses", () => {
  const written: WireLogRecord[] = []
  const print = createHydrationPrinter((record) => void written.push(record))
  const report = {
    type: "hydration",
    component: "Clock",
    path: "#__hamur > main > p",
    server: "<p>1</p>",
    client: "<p>2</p>",
    route: "clock",
  }
  print(report)
  print(report)
  print({ ...report, route: "other" })
  print({ ...report, component: "Other\u001b[31m\nline", route: undefined })
  print({ type: "hydration", component: 1 })
  expect(written.map((record) => [record.level, record.bindings.name, record.msg])).toEqual([
    ["warn", "hamur", diagnostic("HAMUR_W1241", "hydration mismatch in Clock at #__hamur > main > p (clock)")],
    ["warn", "hamur", diagnostic("HAMUR_W1241", "hydration mismatch in Clock at #__hamur > main > p (other)")],
    ["warn", "hamur", diagnostic("HAMUR_W1241", "hydration mismatch in Other[31m line at #__hamur > main > p")],
  ])
})

test("a reason is kept when it is a string and shows after the path in the terminal line", () => {
  const base = { component: "Clock", path: "#__hamur > p", server: "a", client: "b", route: "clock" }
  expect(hydrationMessage({ ...base, reason: "NG0500: x" })).toEqual({ ...base, reason: "NG0500: x" })
  expect(hydrationMessage({ ...base, reason: 1 })).toBeUndefined()
  const written: WireLogRecord[] = []
  createHydrationPrinter((record) => void written.push(record))({ ...base, reason: "NG0500: x" })
  expect(written.map((record) => record.msg)).toEqual([
    diagnostic("HAMUR_W1241", "hydration mismatch in Clock at #__hamur > p · NG0500: x (clock)").replace(/\n/g, " "),
  ])
})
