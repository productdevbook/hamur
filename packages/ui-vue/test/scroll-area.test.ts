import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { CSPProvider } from '../src/csp-provider'
import { ScrollArea } from '../src/scroll-area'
import { flush, render, screen } from './upstream/helpers'

function scrollArea(sized = true) {
  // A browser scrolls only a viewport whose content is larger than it.
  return h(
    ScrollArea.Root,
    { 'data-testid': 'root', style: sized ? { width: '100px', height: '100px' } : undefined },
    () => [
      h(
        ScrollArea.Viewport,
        { 'data-testid': 'viewport', style: sized ? { width: '100%', height: '100%' } : undefined },
        () =>
          h(ScrollArea.Content, { 'data-testid': 'content' }, () =>
            sized ? h('div', { style: { width: '1000px', height: '1000px' } }) : 'Content',
          ),
      ),
      h(ScrollArea.Scrollbar, { 'data-testid': 'scrollbar', keepMounted: true }, () =>
        h(ScrollArea.Thumb, { 'data-testid': 'thumb' }),
      ),
      h(ScrollArea.Corner, { 'data-testid': 'corner' }),
    ],
  )
}

describe('ScrollArea (Vue)', () => {
  it('renders the parts with their roles and data attributes', async () => {
    await render(() => scrollArea(false))
    const root = screen.getByTestId('root')
    const viewport = screen.getByTestId('viewport')
    expect(root).toHaveAttribute('role', 'presentation')
    expect(root.style.position).toBe('relative')
    expect(viewport.getAttribute('data-id')).toMatch(/-viewport$/)
    expect(viewport.style.overflow).toBe('scroll')
    // A viewport that does not scroll stays out of the tab order.
    expect(viewport).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('content')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('scrollbar')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('scrollbar')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-orientation', 'vertical')
    // Nothing overflows, so there is no corner.
    expect(screen.queryByTestId('corner')).toBeNull()
  })

  it('does not render a scrollbar that has nothing to scroll without keepMounted', async () => {
    await render(() =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Viewport, null, () => 'Content'),
        h(ScrollArea.Scrollbar, { 'data-testid': 'scrollbar' }),
      ]),
    )
    expect(screen.queryByTestId('scrollbar')).toBeNull()
  })

  it('renders the style element with the CSP nonce, or none when styles are disabled', async () => {
    await render(() =>
      h(CSPProvider, { nonce: 'test-nonce' }, () =>
        h(ScrollArea.Root, { 'data-testid': 'root' }, () => h(ScrollArea.Viewport)),
      ),
    )
    const style = Array.from(document.querySelectorAll('style')).find((element) =>
      element.textContent?.includes('scrollbar-width:none'),
    )
    expect(style).toBeDefined()
    // A browser hides the attribute of an element that has a nonce; the property stays.
    expect(style!.nonce || style!.getAttribute('nonce')).toBe('test-nonce')
    expect(style!.textContent).toContain('scrollbar-width:none')
  })

  it('does not render the style element with disableStyleElements', async () => {
    const count = () =>
      Array.from(document.querySelectorAll('style')).filter((element) =>
        element.textContent?.includes('scrollbar-width:none'),
      ).length
    const before = count()
    await render(() =>
      h(CSPProvider, { disableStyleElements: true }, () =>
        h(ScrollArea.Root, null, () => h(ScrollArea.Viewport)),
      ),
    )
    expect(count()).toBe(before)
  })

  it('attributes a scroll that follows user input in the same task to the user', async () => {
    await render(() => scrollArea())
    const root = screen.getByTestId('root')
    const viewport = screen.getByTestId('viewport')
    expect(root).not.toHaveAttribute('data-scrolling')

    // No await between the two: the scroll must see that the wheel came first.
    viewport.dispatchEvent(new Event('wheel', { bubbles: true }))
    viewport.scrollTop = 10
    viewport.dispatchEvent(new Event('scroll'))
    await flush()

    expect(root).toHaveAttribute('data-scrolling')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-scrolling')
  })

  it('does not report a scroll without user input as scrolling', async () => {
    await render(() => scrollArea())
    const viewport = screen.getByTestId('viewport')

    viewport.scrollTop = 10
    viewport.dispatchEvent(new Event('scroll'))
    await nextTick()

    expect(screen.getByTestId('root')).not.toHaveAttribute('data-scrolling')
  })

  it('keeps a scroll snap type set on the viewport while the thumb is dragged', async () => {
    await render(() =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Viewport, {
          'data-testid': 'viewport',
          style: { scrollSnapType: 'y mandatory' },
        }),
        h(ScrollArea.Scrollbar, { keepMounted: true }, () =>
          h(ScrollArea.Thumb, { 'data-testid': 'thumb' }),
        ),
      ]),
    )
    const viewport = screen.getByTestId('viewport')
    const thumb = screen.getByTestId('thumb')
    Object.defineProperties(thumb, {
      setPointerCapture: { configurable: true, value: () => {} },
      hasPointerCapture: { configurable: true, value: () => true },
      releasePointerCapture: { configurable: true, value: () => {} },
    })
    expect(viewport.style.scrollSnapType).toBe('y mandatory')

    thumb.dispatchEvent(
      Object.assign(new Event('pointerdown', { bubbles: true }), {
        button: 0,
        clientY: 0,
        pointerId: 1,
      }),
    )
    expect(viewport.style.scrollSnapType).toBe('none')

    // The viewport renders again while the drag holds the override.
    viewport.dispatchEvent(new Event('wheel', { bubbles: true }))
    viewport.scrollTop = 1
    viewport.dispatchEvent(new Event('scroll'))
    await flush()
    expect(viewport.style.scrollSnapType).toBe('none')

    thumb.dispatchEvent(
      Object.assign(new Event('pointerup', { bubbles: true }), { button: 0, pointerId: 1 }),
    )
    expect(viewport.style.scrollSnapType).toBe('y mandatory')
  })
})
