import { expect, test } from "bun:test"
import { stepsTable, type StepEvent } from "./steps.ts"

const step = (name: string, seconds: number, extra: Partial<StepEvent> = {}): StepEvent => ({
  name,
  cat: "step",
  ph: "X",
  ts: 0,
  dur: seconds * 1e6,
  ...extra,
})

const run = (minify: number, imports: number): StepEvent[] => [
  step("scan", 2, { cat: "phase" }),
  step("scan/pages", 0.5),
  step("client/bun-build", 10, {
    cat: "bun",
    args: { plugins: { "hamur-imports": { onResolve: [1000, imports * 1000] }, tiny: { onLoad: [3, 1] } } },
  }),
  step("client/stable-chunks/minify", minify),
  step("hook:build:done", 0.001, { cat: "hook" }),
]

test("stepsTable lists the steps above 1 % of a row's median wall time as medians, without the phases", () => {
  const lines = stepsTable([
    { label: "cold", wall: 40, traces: [run(8, 1), run(9, 1.2), run(30, 0.9)] },
    { label: "warm", wall: 10, traces: [run(1, 0.05), run(1, 0.05), run(1, 0.05)] },
  ])
  expect(lines).toEqual([
    "| Step | cold | warm |",
    "| --- | ---: | ---: |",
    "| scan/pages | 0.50 | 0.50 |",
    "| client/bun-build | 10.00 | 10.00 |",
    "| client/bun-build: hamur-imports onResolve | 1.00 | 0.05 |",
    "| client/bun-build: plugin callbacks | 1.00 | 0.05 |",
    "| client/stable-chunks/minify | 9.00 | 1.00 |",
  ])
})

test("stepsTable writes - where a row did not run a step", () => {
  const lines = stepsTable([
    { label: "a", wall: 1, traces: [[step("analyze", 0.5)]] },
    { label: "b", wall: 1, traces: [[step("licenses", 0.5)]] },
  ])
  expect(lines.slice(2)).toEqual(["| analyze | 0.50 | - |", "| licenses | - | 0.50 |"])
})
