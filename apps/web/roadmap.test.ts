import { expect, test } from "bun:test"
import { ROADMAP } from "./lib/roadmap-data.ts"

const REFERENCE = /\*\*\[|\bC-\d+|\bD\d+[a-z]?\b|\u00a7|\b\d{4}-\d{2}-\d{2}\b|\bchapters? \d+|#\d+/

test("the roadmap has milestones with unique ids", () => {
  expect(ROADMAP.milestones.length).toBeGreaterThan(0)
  const ids = ROADMAP.milestones.map(({ id }) => id)
  expect(new Set(ids).size).toBe(ids.length)
})

test("every milestone has a name, a goal and counts that add up", () => {
  for (const milestone of ROADMAP.milestones) {
    expect(milestone.name.length).toBeGreaterThan(0)
    expect(milestone.goal.length).toBeGreaterThan(0)
    expect(milestone.closed).toBeGreaterThanOrEqual(0)
    expect(milestone.closed).toBeLessThanOrEqual(milestone.total)
  }
})

test("no goal carries a reference to a document or an item", () => {
  for (const milestone of ROADMAP.milestones) expect(REFERENCE.exec(milestone.goal)?.[0]).toBeUndefined()
})
