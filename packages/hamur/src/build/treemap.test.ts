import { expect, test } from "bun:test"
import { squarify } from "./treemap.ts"

const area = { x: 10, y: 20, w: 600, h: 400 }
const AREA = area.w * area.h

test("squarify tiles the area, gives each value its share and keeps the input order", () => {
  const values = [6, 6, 4, 3, 2, 2, 1]
  const rects = squarify(values, area)
  const total = values.reduce((a, b) => a + b, 0)
  expect(rects).toHaveLength(values.length)
  rects.forEach((rect, i) => expect(rect.w * rect.h).toBeCloseTo((values[i]! / total) * AREA, 6))
  for (const rect of rects) {
    expect(rect.x).toBeGreaterThanOrEqual(area.x - 1e-9)
    expect(rect.y).toBeGreaterThanOrEqual(area.y - 1e-9)
    expect(rect.x + rect.w).toBeLessThanOrEqual(area.x + area.w + 1e-9)
    expect(rect.y + rect.h).toBeLessThanOrEqual(area.y + area.h + 1e-9)
  }
})

test("squarify rectangles do not overlap", () => {
  const rects = squarify([50, 30, 20, 10, 10, 5, 3, 1], area)
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i]!
      const b = rects[j]!
      const overlapW = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const overlapH = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      expect(overlapW > 1e-9 && overlapH > 1e-9).toBe(false)
    }
  }
})

test("squarify keeps the aspect ratios near square for the classic example", () => {
  const rects = squarify([6, 6, 4, 3, 2, 2, 1], { x: 0, y: 0, w: 6, h: 4 })
  for (const rect of rects) expect(Math.max(rect.w / rect.h, rect.h / rect.w)).toBeLessThan(3)
})

test("squarify gives a zero value and an empty area no size", () => {
  const rects = squarify([5, 0, 5], area)
  expect(rects[1]!.w * rects[1]!.h).toBe(0)
  expect(squarify([1, 2], { x: 0, y: 0, w: 0, h: 10 }).every((rect) => rect.w * rect.h === 0)).toBe(true)
  expect(squarify([], area)).toEqual([])
})
