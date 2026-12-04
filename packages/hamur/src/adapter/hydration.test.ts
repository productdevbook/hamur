import { afterEach, expect, spyOn, test } from "bun:test"
import {
  hydrationReports,
  installHydrationReport,
  onHydration,
  reportHydrationMismatch,
  setHydrationRoute,
  snapshotHydration,
} from "./hydration.ts"

const counter = () => (globalThis as Record<string, unknown>).__hamur_hydration

afterEach(() => {
  setHydrationRoute(() => undefined)
})

test("before the dev entry installs it, a report does nothing and a snapshot compares nothing", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    reportHydrationMismatch({ component: "Early", path: "#__hamur", server: "a", client: "b" })
    const early = snapshotHydration({ innerHTML: "a" } as Element)
    expect(early.active).toBe(false)
    expect(early.compare("Early", "b", true)).toBe(false)
    expect(hydrationReports()).toEqual([])
    expect(counter()).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  } finally {
    warn.mockRestore()
  }
})

test("a report prints one console line, counts, sends one hydration message with the route and reaches the page hook, once per component and path", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    let open = false
    const sent: string[] = []
    const { flush } = installHydrationReport("console", "/_hamur/open-in-editor", (text) => {
      if (!open) return false
      sent.push(text)
      return true
    })
    expect(counter()).toBe(0)
    setHydrationRoute(() => "clock")
    const heard: unknown[] = []
    const stop = onHydration((report) => void heard.push(report.path))
    const report = {
      component: "Clock",
      path: "#__hamur > main > p",
      server: "<p>1</p>",
      client: "<p>2</p>",
      file: "app/pages/clock.tsx:3:5",
    }
    reportHydrationMismatch(report)
    reportHydrationMismatch(report)
    reportHydrationMismatch({ ...report, path: "#__hamur > main > span", server: "x".repeat(9_000), route: "given" })
    stop()
    expect(counter()).toBe(2)
    expect(warn.mock.calls.map((call) => call[0])).toEqual([
      "[hamur] hydration mismatch in Clock at #__hamur > main > p",
      "[hamur] hydration mismatch in Clock at #__hamur > main > span",
    ])
    expect(heard).toEqual(["#__hamur > main > p", "#__hamur > main > span"])
    expect(sent).toEqual([])
    open = true
    flush()
    const messages = sent.map((text) => JSON.parse(text))
    expect(messages[0]).toEqual({ type: "hydration", ...report, route: "clock" })
    expect(messages[1].route).toBe("given")
    expect(messages[1].server).toHaveLength(8_001)
    expect(hydrationReports().map((entry) => entry.route)).toEqual(["clock", "given"])
  } finally {
    warn.mockRestore()
  }
})
