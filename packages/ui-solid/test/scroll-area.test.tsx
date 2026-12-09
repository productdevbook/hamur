import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { ScrollArea } from '../src/scroll-area'

describe('ScrollArea', () => {
  // The upstream tests that build a `pointerover` with a faked `composedPath` (to reach React's
  // synthetic `onPointerEnter`) are named divergences; this drives the native events.
  it('marks the scrollbar hovered while the pointer moves over the viewport', () => {
    const { container } = render(() => (
      <ScrollArea.Root data-testid="root">
        <ScrollArea.Viewport data-testid="viewport">
          <div style={{ width: '1000px', height: '1000px' }} />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar keepMounted data-testid="scrollbar" />
      </ScrollArea.Root>
    ))
    flush()
    const root = container.querySelector('[data-testid="root"]')!
    const viewport = container.querySelector('[data-testid="viewport"]')!
    const scrollbar = container.querySelector('[data-testid="scrollbar"]')!
    root.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true }))
    flush()
    expect(scrollbar.hasAttribute('data-hovering')).toBe(false)
    viewport.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }))
    flush()
    expect(scrollbar.hasAttribute('data-hovering')).toBe(true)
    root.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true }))
    flush()
    expect(scrollbar.hasAttribute('data-hovering')).toBe(false)
  })

  it('keeps what the controller writes to the viewport when its own style updates', () => {
    const { container } = render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" style={{ width: '100%' }} />
      </ScrollArea.Root>
    ))
    flush()
    const viewport = container.querySelector('[data-testid="viewport"]') as HTMLElement
    expect(viewport.style.overflow).toBe('scroll')
    expect(viewport.style.width).toBe('100%')
    viewport.style.scrollSnapType = 'y mandatory'
    viewport.style.setProperty('--scroll-area-overflow-y-end', '12px')
    flush()
    expect(viewport.style.scrollSnapType).toBe('y mandatory')
    expect(viewport.style.getPropertyValue('--scroll-area-overflow-y-end')).toBe('12px')
  })
})
