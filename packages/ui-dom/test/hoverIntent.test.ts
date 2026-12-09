// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { HoverIntent } from '../src/popups/hoverIntent'

function createIntent() {
  const store = {
    context: { events: { on() {} } },
    select: () => null,
  }
  return new HoverIntent(store)
}

function createElements() {
  document.body.innerHTML =
    '<div id="scope"><button id="trigger"></button><div id="pos"></div></div>'
  return {
    scopeElement: document.getElementById('scope') as HTMLElement,
    triggerElement: document.getElementById('trigger') as HTMLElement,
    positionerElement: document.getElementById('pos') as HTMLElement,
  }
}

describe('HoverIntent.isBlockingOutsidePointerEvents', () => {
  it('is true while the block is in place and false once restored', () => {
    const intent = createIntent()
    const elements = createElements()
    expect(intent.isBlockingOutsidePointerEvents).toBe(false)

    intent.blockOutsidePointerEvents(elements)
    expect(intent.isBlockingOutsidePointerEvents).toBe(true)

    intent.restoreOutsidePointerEvents()
    expect(intent.isBlockingOutsidePointerEvents).toBe(false)
  })

  it('is false once another popup takes over the scope element', () => {
    const first = createIntent()
    const second = createIntent()
    const elements = createElements()

    first.blockOutsidePointerEvents(elements)
    expect(first.isBlockingOutsidePointerEvents).toBe(true)

    second.blockOutsidePointerEvents(elements)
    expect(first.isBlockingOutsidePointerEvents).toBe(false)
    expect(second.isBlockingOutsidePointerEvents).toBe(true)
  })
})
