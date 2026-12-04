import { expect, test } from "bun:test"
import { axisSeconds, consentChips, segments, shortSrc, shownStatus } from "./devtools-model.ts"

test("a script waiting on a consent that is not granted is blocked; granted, it is waiting", () => {
  expect(shownStatus({ status: "awaitingLoad", consent: { category: "ads", granted: false } })).toBe("blocked")
  expect(shownStatus({ status: "awaitingLoad", consent: { category: "ads", granted: true } })).toBe("waiting")
  expect(shownStatus({ status: "awaitingLoad" })).toBe("waiting")
  expect(shownStatus({ status: "loaded" })).toBe("ready")
  expect(shownStatus({ status: "error" })).toBe("failed")
})

test("the bar has a segment per status from its change to the next, the last until now, on an axis of at least 3 s", () => {
  expect(axisSeconds(900)).toBe(3)
  expect(axisSeconds(4200)).toBe(5)
  const bar = segments(
    {
      timeline: [
        { status: "awaitingLoad", at: 0 },
        { status: "loading", at: 600 },
        { status: "loaded", at: 900 },
      ],
    },
    3000,
    3,
  )
  expect(bar.map(({ status, left, width }) => [status, Math.round(left), Math.round(width)])).toEqual([
    ["waiting", 0, 20],
    ["loading", 20, 10],
    ["ready", 30, 70],
  ])
})

test("a still-blocked script's last segment is blocked, and a segment never runs past the axis", () => {
  const bar = segments(
    { timeline: [{ status: "awaitingLoad", at: 1000 }], consent: { category: "ads", granted: false } },
    9000,
    3,
  )
  expect(bar).toHaveLength(1)
  expect(bar[0]!.status).toBe("blocked")
  expect(bar[0]!.left).toBeCloseTo(33.33, 1)
  expect(bar[0]!.left + bar[0]!.width).toBeCloseTo(100, 5)
})

test("consentChips and shortSrc", () => {
  expect(consentChips(undefined)).toEqual([])
  expect(consentChips({ all: true, granted: [], denied: [] })).toEqual([{ text: "all granted", granted: true }])
  expect(consentChips({ all: false, granted: ["analytics"], denied: ["ads"] })).toEqual([
    { text: "analytics granted", granted: true },
    { text: "ads denied", granted: false },
  ])
  expect(shortSrc("https://plausible.io/js/script.js")).toBe("plausible.io/js/script.js")
  expect(shortSrc("/vendor/x.js")).toBe("/vendor/x.js")
})
