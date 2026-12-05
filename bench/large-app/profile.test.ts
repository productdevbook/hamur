import { expect, test } from "bun:test"
import { phaseMarkdown, splitProfile, type CpuProfile } from "./profile.ts"

const frame = (functionName: string, url: string, lineNumber: number) => ({ functionName, url, lineNumber })

const profile: CpuProfile = {
  startTime: 5_000_000,
  nodes: [
    { id: 1, callFrame: frame("(root)", "", -1), children: [2, 3, 4] },
    { id: 2, callFrame: frame("alpha", "file:///app/a.ts", 4) },
    { id: 3, callFrame: frame("beta", "file:///app/b.ts", 9) },
    { id: 4, callFrame: frame("(idle)", "", -1) },
  ],
  samples: [2, 2, 3, 3, 2, 4, 3],
  timeDeltas: [100_000, 100_000, 100_000, 100_000, 100_000, 100_000, 50_000],
}

test("each sample lands in the window that holds its time, read from startTime and timeDeltas", () => {
  const split = splitProfile(profile, [
    { name: "scan", start: 0, ms: 250 },
    { name: "client", start: 250, ms: 350 },
    { name: "tail", start: 600, ms: 50 },
  ])
  const [scan, client, tail] = split.phases
  expect(scan!.profile.samples).toEqual([2, 2])
  expect(client!.profile.samples).toEqual([3, 3, 2])
  expect(tail!.profile.samples).toEqual([4])
  expect(client!.profile.startTime).toBe(5_250_000)
  expect(client!.profile.timeDeltas).toEqual([50_000, 100_000, 100_000])
  expect(split.total).toBe(7)
  expect(split.inside).toBe(6)
})

test("the top table is by self time with file and line, and idle time is not JavaScript", () => {
  const { phases } = splitProfile(profile, [
    { name: "client", start: 250, ms: 350 },
    { name: "tail", start: 600, ms: 50 },
  ])
  expect(phases[0]!.top).toEqual([
    { name: "beta", file: "file:///app/b.ts", line: 10, ms: 200 },
    { name: "alpha", file: "file:///app/a.ts", line: 5, ms: 150 },
  ])
  expect(phases[0]!.jsMs).toBe(350)
  expect(phases[1]!.jsMs).toBe(0)
  const text = phaseMarkdown("edit leaf", phases[0]!)
  expect(text).toContain("JavaScript: 350 ms of 350 ms (100.0 %)")
  expect(text).toContain("| 200 | `beta` | /app/b.ts:10 |")
})

test("a sample's duration is clipped to the window, including one that starts before it", () => {
  const { phases } = splitProfile(profile, [{ name: "mid", start: 150, ms: 100 }])
  expect(phases[0]!.profile.samples).toEqual([2])
  expect(phases[0]!.top).toEqual([{ name: "alpha", file: "file:///app/a.ts", line: 5, ms: 100 }])
  expect(phases[0]!.jsMs).toBe(100)
})

test("a window past the last sample throws", () => {
  expect(() => splitProfile(profile, [{ name: "client", start: 400, ms: 500 }])).toThrow(
    "profile: phase client ends at 900 ms, after the last sample at 650 ms",
  )
})

test("only the 30 largest functions are listed", () => {
  const many: CpuProfile = {
    startTime: 0,
    nodes: [
      { id: 1, callFrame: frame("(root)", "", -1) },
      ...Array.from({ length: 40 }, (_, i) => ({ id: i + 2, callFrame: frame(`f${i}`, "file:///x.ts", i) })),
    ],
    samples: Array.from({ length: 40 }, (_, i) => i + 2),
    timeDeltas: Array.from({ length: 40 }, () => 1000),
  }
  const [cut] = splitProfile(many, [{ name: "client", start: 0, ms: 40 }]).phases
  expect(cut!.top).toHaveLength(30)
})
