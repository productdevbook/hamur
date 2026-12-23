// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { clearSelectionWithin, shouldIgnoreSwipeForTextSelection } from '../src/swipe-selection'

const isJSDOM = /jsdom/.test(navigator.userAgent)

describe.skipIf(!isJSDOM)('swipe selection', () => {
  afterEach(() => {
    window.getSelection()!.removeAllRanges()
    document.body.innerHTML = ''
  })
  const render = () => {
    document.body.innerHTML = '<div><p>Inside</p><input value="Typed"></div><p>Outside</p>'
    const box = document.querySelector('div')!
    return { box, inside: box.querySelector('p')!, outside: document.body.lastElementChild! }
  }
  const select = (element: Element) => window.getSelection()!.selectAllChildren(element)

  it('ignores a swipe over selected text of the element', () => {
    const { box, inside } = render()
    expect(shouldIgnoreSwipeForTextSelection(document, box)).toBe(false)
    select(inside)
    expect(shouldIgnoreSwipeForTextSelection(document, box)).toBe(true)
  })

  it('ignores a swipe over selected text of a focused input', () => {
    const { box } = render()
    const input = box.querySelector('input')!
    input.focus()
    input.setSelectionRange(1, 1)
    expect(shouldIgnoreSwipeForTextSelection(document, box)).toBe(false)
    input.setSelectionRange(1, 3)
    expect(shouldIgnoreSwipeForTextSelection(document, box)).toBe(true)
  })

  it('clears only a selection of the element', () => {
    const { box, inside, outside } = render()
    select(outside)
    clearSelectionWithin(box)
    expect(window.getSelection()!.toString()).toBe('Outside')
    select(inside)
    clearSelectionWithin(box)
    expect(window.getSelection()!.toString()).toBe('')
  })
})
