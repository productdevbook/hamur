import { describe, expect, it } from 'vitest'
import { findLineIndex, getInlineReferenceRect, getLineRects } from '../src/inline-rect'

function rect(left: number, top: number, right: number, bottom: number) {
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

// A link wrapped over three lines, like inline text: it ends line one, fills line two, starts line three.
const WRAPPED = [rect(200, 0, 400, 20), rect(0, 20, 400, 40), rect(0, 40, 120, 60)]

describe('inline-rect', () => {
  describe('getLineRects', () => {
    it('groups rects on the same line and keeps the bounding fallback', () => {
      const { lines, fallback } = getLineRects([
        rect(0, 0, 50, 20),
        rect(50, 1, 100, 21),
        rect(0, 20, 30, 40),
      ])
      expect(lines).toHaveLength(2)
      expect(lines[0]).toMatchObject({ left: 0, right: 100, top: 0, bottom: 21, width: 100 })
      expect(fallback).toMatchObject({ left: 0, top: 0, right: 100, bottom: 40, x: 0, y: 0 })
    })

    it('sorts rects by top before grouping', () => {
      const { lines } = getLineRects([rect(0, 20, 30, 40), rect(0, 0, 50, 20)])
      expect(lines.map((line) => line.top)).toEqual([0, 20])
    })

    it('returns no lines for no rects', () => {
      expect(getLineRects([]).lines).toEqual([])
    })
  })

  describe('findLineIndex', () => {
    it('finds the line under a point with a 2px tolerance and -1 outside', () => {
      const { lines } = getLineRects(WRAPPED)
      expect(findLineIndex(lines, 300, 10)).toBe(0)
      expect(findLineIndex(lines, 10, 50)).toBe(2)
      expect(findLineIndex(lines, 401.5, 10)).toBe(0)
      expect(findLineIndex(lines, 404, 10)).toBe(-1)
      expect(findLineIndex(lines, 300, 50)).toBe(-1)
    })
  })

  describe('getInlineReferenceRect', () => {
    const reference = { getClientRects: () => WRAPPED }

    it('returns null for a single line', () => {
      const single = { getClientRects: () => [rect(0, 0, 10, 10)] }
      expect(getInlineReferenceRect(single, 'bottom', undefined)).toBe(null)
    })

    it('reuses the captured line index', () => {
      const result = getInlineReferenceRect(reference, 'bottom', { x: 0, y: 0, lineIndex: 2 })
      expect(result).toMatchObject({ left: 0, top: 40, right: 120, bottom: 60 })
    })

    it('finds the line under the captured point without an index', () => {
      const result = getInlineReferenceRect(reference, 'bottom', { x: 300, y: 10 })
      expect(result).toMatchObject({ left: 200, top: 0, right: 400, bottom: 20 })
    })

    it('anchors a top placement to the first line and a bottom placement to the last', () => {
      expect(getInlineReferenceRect(reference, 'top', undefined)).toMatchObject({
        left: 200,
        right: 400,
        top: 0,
        bottom: 60,
      })
      expect(getInlineReferenceRect(reference, 'bottom', undefined)).toMatchObject({
        left: 0,
        right: 120,
        top: 0,
        bottom: 60,
      })
    })

    it('spans the full width for side placements, at the edge lines', () => {
      expect(getInlineReferenceRect(reference, 'left', undefined)).toMatchObject({
        left: 0,
        right: 400,
        top: 20,
        bottom: 60,
      })
      expect(getInlineReferenceRect(reference, 'right', undefined)).toMatchObject({
        left: 0,
        right: 400,
        top: 0,
        bottom: 40,
      })
    })

    it('uses the bounding rect for two disjoint lines with a point', () => {
      const split = { getClientRects: () => [rect(300, 0, 400, 20), rect(0, 20, 100, 40)] }
      const result = getInlineReferenceRect(split, 'bottom', { x: 1000, y: 1000 })
      expect(result).toMatchObject({ left: 0, top: 0, right: 400, bottom: 40 })
    })
  })
})
