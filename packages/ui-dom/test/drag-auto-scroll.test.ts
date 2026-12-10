// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { AUTO_SCROLL_EDGE, autoScrollOnDrag } from '../src/drag-auto-scroll'

function trackPageScroll() {
  const page = document.createElement('html')
  let scrollTop = 100
  Object.defineProperty(page, 'scrollTop', {
    configurable: true,
    get: () => scrollTop,
    set: (next: number) => {
      scrollTop = next
    },
  })
  Object.defineProperty(document, 'scrollingElement', { configurable: true, get: () => page })
  return () => scrollTop
}

afterEach(() => {
  document.body.innerHTML = ''
  delete (document as any).scrollingElement
})

describe('autoScrollOnDrag', () => {
  it('leaves the page alone without a scroll container by default', () => {
    const scrollTop = trackPageScroll()
    const element = document.createElement('div')
    document.body.append(element)

    autoScrollOnDrag(element, { clientX: 10, clientY: window.innerHeight - 1 }, 'block')

    expect(scrollTop()).toBe(100)
  })

  it('scrolls the page against the viewport edges with the document option', () => {
    const scrollTop = trackPageScroll()
    const element = document.createElement('div')
    document.body.append(element)

    autoScrollOnDrag(element, { clientX: 10, clientY: window.innerHeight - 1 }, 'block', {
      document: true,
    })
    expect(scrollTop()).toBe(100 + AUTO_SCROLL_EDGE / 2)

    autoScrollOnDrag(element, { clientX: 10, clientY: 1 }, 'block', { document: true })
    autoScrollOnDrag(element, { clientX: 10, clientY: 1 }, 'block', { document: true })
    expect(scrollTop()).toBe(100 - AUTO_SCROLL_EDGE / 2)

    autoScrollOnDrag(element, { clientX: 10, clientY: window.innerHeight / 2 }, 'block', {
      document: true,
    })
    expect(scrollTop()).toBe(100 - AUTO_SCROLL_EDGE / 2)
  })
})
