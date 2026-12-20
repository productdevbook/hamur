import { expect, test } from "bun:test"
import { markMetric, nextMark } from "./form-room.ts"

test("a mark is told once on the way up, and again only after the count fell ten points below it", () => {
  const next = (count: number, told: number) => nextMark({ count, max: 1000 }, told)
  expect([next(0, 0), next(799, 0), next(800, 0), next(1000, 0)]).toEqual([0, 0, 80, 100])
  expect([next(801, 80), next(799, 80), next(700, 80), next(699, 80)]).toEqual([80, 80, 80, 0])
  expect([next(1001, 100), next(999, 100), next(900, 100), next(899, 100), next(0, 100)]).toEqual([
    100, 100, 100, 80, 0,
  ])
})

test("the mark of a form with the longest name fits a metric", async () => {
  expect(await markMetric()).toBe("forms")
  expect(await markMetric(`a${"b".repeat(63)}`)).toMatch(/^forms:[0-9a-f]{32}$/)
})
