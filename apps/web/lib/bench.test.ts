import { expect, test } from "bun:test"
import type { BenchResult } from "../build/home-source.ts"
import { barsOf, behind, METRICS } from "./bench.ts"

const metric = (key: string) => METRICS.find((metric) => metric.key === key)!

const results = [
  { framework: "Hamur", runtime: "bun", buildS: 1, homeRps: 900, installMb: 2, sourceMb: 1.25 },
  { framework: "Other", runtime: "node", buildS: 4, homeRps: 1800, installMb: 10 },
] as BenchResult[]

test("the best result is first and the longest bar is whole", () => {
  expect(barsOf(results, metric("buildS"))).toEqual([
    { name: "Hamur on Bun", own: true, value: 1, shown: "1 s", part: 0.25 },
    { name: "Other", own: false, value: 4, shown: "4 s", part: 1 },
  ])
  expect(barsOf(results, metric("homeRps")).map(({ name, shown }) => `${name} ${shown}`)).toEqual([
    "Other 1,800",
    "Hamur on Bun 900",
  ])
})

test("a framework without a figure is left out, and the source of Hamur counts for its size", () => {
  expect(barsOf(results, metric("coldStartMs"))).toEqual([])
  expect(barsOf(results, metric("installMb"))[0]!.shown).toBe("3.3 MB")
})

test("behind names each figure that another framework leads in", () => {
  expect(behind(results)).toBe("Another framework leads in home pages a second (Other).")
  expect(behind(results.slice(0, 1))).toBe("")
})
