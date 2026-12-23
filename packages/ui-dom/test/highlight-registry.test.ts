import { describe, expect, it } from 'vitest'
import { createTextHighlight } from '../src/highlight-registry'

class FakeHighlight extends Set<AbstractRange> {
  priority = 0
}
const createWindow = () => {
  const highlights = new Map<string, FakeHighlight>()
  return { win: { CSS: { highlights }, Highlight: FakeHighlight } as unknown as Window, highlights }
}
const range = (name: string) => ({ name }) as unknown as AbstractRange

describe('createTextHighlight', () => {
  it('shares one highlight per name and removes only its own ranges', () => {
    const { win, highlights } = createWindow()
    const [a, b, c] = ['a', 'b', 'c'].map(range)
    const first = createTextHighlight(win, 'find')
    const second = createTextHighlight(win, 'find')
    first.set([a, b])
    second.set([c])
    expect(highlights.size).toBe(1)
    expect([...highlights.get('find')!]).toEqual([a, b, c])
    first.set([b])
    expect([...highlights.get('find')!]).toEqual([b, c])
    first.dispose()
    first.dispose()
    expect([...highlights.get('find')!]).toEqual([c])
    second.dispose()
    expect(highlights.has('find')).toBe(false)
  })

  it('marks nothing after it is disposed, and starts again under the name', () => {
    const { win, highlights } = createWindow()
    const first = createTextHighlight(win, 'find')
    first.dispose()
    first.set([range('a')])
    expect(highlights.has('find')).toBe(false)
    createTextHighlight(win, 'find').set([range('b')])
    expect(highlights.get('find')!.size).toBe(1)
  })

  it('gives the highlight its priority', () => {
    const { win, highlights } = createWindow()
    createTextHighlight(win, 'find')
    createTextHighlight(win, 'find-current', 1)
    expect(highlights.get('find')!.priority).toBe(0)
    expect(highlights.get('find-current')!.priority).toBe(1)
  })

  it('leaves the highlight it made while the app marks with it', () => {
    const { win, highlights } = createWindow()
    const marks = createTextHighlight(win, 'find')
    marks.set([range('a')])
    const own = range('app')
    highlights.get('find')!.add(own)
    marks.dispose()
    expect([...highlights.get('find')!]).toEqual([own])
  })

  it("adds to the app's own highlight and leaves it", () => {
    const { win, highlights } = createWindow()
    const own = new FakeHighlight([range('app')])
    highlights.set('find', own)
    const marks = createTextHighlight(win, 'find', 3)
    marks.set([range('a')])
    expect(highlights.get('find')).toBe(own)
    expect(own.size).toBe(2)
    expect(own.priority).toBe(0)
    marks.dispose()
    expect(highlights.get('find')).toBe(own)
    expect(own.size).toBe(1)
  })

  it('does nothing without the API', () => {
    const marks = createTextHighlight({} as Window, 'find')
    expect(() => {
      marks.set([range('a')])
      marks.dispose()
    }).not.toThrow()
  })
})
