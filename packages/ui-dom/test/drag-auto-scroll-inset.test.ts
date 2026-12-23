// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { autoScrollOnDrag, getDragScrollport } from '../src/drag-auto-scroll'

describe('autoScrollOnDrag: inset', () => {
  let scroller: HTMLElement
  let element: HTMLElement
  beforeEach(() => {
    scroller = document.createElement('div')
    scroller.style.cssText = 'overflow: auto; width: 200px; height: 200px'
    Object.defineProperties(scroller, {
      clientHeight: { value: 200 },
      scrollHeight: { value: 1000 },
      clientWidth: { value: 200 },
      scrollWidth: { value: 200 },
    })
    scroller.getBoundingClientRect = () => new DOMRect(0, 100, 200, 200)
    element = document.createElement('div')
    element.style.height = '1000px'
    scroller.append(element)
    document.body.append(scroller)
    scroller.scrollTop = 500
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('finds the scroll container of each axis', () => {
    expect(getDragScrollport(element, 'block')).toEqual({
      container: scroller,
      start: 100,
      end: 300,
    })
    expect(getDragScrollport(element, 'inline')).toBe(null)
  })

  it('measures the start edge from what covers it', () => {
    const event = { clientX: 50, clientY: 145 }
    autoScrollOnDrag(element, event, 'block')
    expect(scroller.scrollTop).toBe(500)
    autoScrollOnDrag(element, event, 'block', { inset: { start: 40 } })
    expect(scroller.scrollTop).toBeLessThan(500)
  })

  it('measures the end edge from what covers it', () => {
    const event = { clientX: 50, clientY: 255 }
    autoScrollOnDrag(element, event, 'block')
    expect(scroller.scrollTop).toBe(500)
    autoScrollOnDrag(element, event, 'block', { inset: { end: 40 } })
    expect(scroller.scrollTop).toBeGreaterThan(500)
  })
})
