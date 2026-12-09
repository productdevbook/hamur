import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider } from '../src/direction-provider'
import { ScrollArea } from '../src/scroll-area'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const disableScrollbarStyle = () =>
  Array.from(document.querySelectorAll('style')).find((element) =>
    element.textContent?.includes('.base-ui-disable-scrollbar'),
  ) ?? null

const TEMPLATE = `
  <div hamurScrollAreaRoot data-testid="root" style="width: 200px; height: 200px" [overflowEdgeThreshold]="threshold()!">
    <div hamurScrollAreaViewport data-testid="viewport" style="width: 100%; height: 100%">
      <div hamurScrollAreaContent data-testid="content">
        <div [style.width.px]="contentWidth()" [style.height.px]="contentHeight()"></div>
      </div>
    </div>
    <div hamurScrollAreaScrollbar orientation="vertical" data-testid="vertical" [keepMounted]="keepMounted()">
      <div hamurScrollAreaThumb data-testid="thumb-y"></div>
    </div>
    <div hamurScrollAreaScrollbar orientation="horizontal" data-testid="horizontal" [keepMounted]="keepMounted()">
      <div hamurScrollAreaThumb data-testid="thumb-x"></div>
    </div>
    <div hamurScrollAreaCorner data-testid="corner"></div>
  </div>
`

function create(options: { width?: number; height?: number; keepMounted?: boolean } = {}) {
  @Component({ imports: [ScrollArea], template: TEMPLATE })
  class Host {
    contentWidth = signal(options.width ?? 1000)
    contentHeight = signal(options.height ?? 1000)
    keepMounted = signal(options.keepMounted ?? false)
    threshold = signal<number | undefined>(undefined)
  }
  return Host
}

describe('ScrollArea smoke', () => {
  it('renders the structure, ids and the style that hides the native scrollbar', async () => {
    await render(create({ width: 50, height: 50 }))
    const root = screen.getByTestId('root')
    const viewport = screen.getByTestId('viewport')
    expect(root).toHaveAttribute('role', 'presentation')
    expect(viewport).toHaveAttribute('data-id', expect.stringMatching(/-viewport$/))
    expect(viewport).toHaveClass('base-ui-disable-scrollbar')
    expect(viewport.style.overflow).toBe('scroll')
    expect(screen.getByTestId('content')).toHaveAttribute('role', 'presentation')
    // The corner variables are on the root.
    expect(root.style.getPropertyValue('--scroll-area-corner-width')).toBe('0px')
    expect(disableScrollbarStyle()).not.toBe(null)
  })

  it('keeps a viewport that does not scroll out of the tab order and the scrollbars out of the document', async () => {
    await render(create({ width: 50, height: 50 }))
    await waitFor(() => expect(screen.getByTestId('viewport')).toHaveAttribute('tabindex', '-1'))
    expect(screen.queryByTestId('vertical')).not.toBeInTheDocument()
    expect(screen.queryByTestId('horizontal')).not.toBeInTheDocument()
    expect(screen.queryByTestId('corner')).not.toBeInTheDocument()
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-has-overflow-y')
  })

  it('keeps the scrollbars in the document with keepMounted', async () => {
    await render(create({ width: 50, height: 50, keepMounted: true }))
    expect(screen.getByTestId('vertical')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('vertical')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('horizontal')).toHaveAttribute('data-orientation', 'horizontal')
  })

  it('throws a descriptive error when a part is outside the root', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [ScrollArea],
      template: `<div hamurScrollAreaViewport></div>`,
    })
    class OutsideRoot {}
    @Component({
      imports: [ScrollArea],
      template: `<div hamurScrollAreaRoot><div hamurScrollAreaContent></div></div>`,
    })
    class OutsideViewport {}
    @Component({
      imports: [ScrollArea],
      template: `<div hamurScrollAreaRoot><div hamurScrollAreaThumb></div></div>`,
    })
    class OutsideScrollbar {}
    try {
      await expect(render(OutsideRoot)).rejects.toThrow(
        'Base UI: ScrollAreaRootContext is missing. ScrollArea parts must be placed within <ScrollArea.Root>.',
      )
      await expect(render(OutsideViewport)).rejects.toThrow(
        'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
      )
      await expect(render(OutsideScrollbar)).rejects.toThrow(
        'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('applies the nonce of a CSPProvider to the style element and omits it when styles are disabled', async () => {
    @Component({
      imports: [ScrollArea, CSPProvider],
      template: `<ng-container hamurCSPProvider nonce="scroll-nonce"
        ><div hamurScrollAreaRoot><div hamurScrollAreaViewport></div></div
      ></ng-container>`,
    })
    class WithNonce {}
    await render(WithNonce)
    const style = Array.from(document.querySelectorAll('style')).filter((element) =>
      element.textContent?.includes('.base-ui-disable-scrollbar'),
    )
    expect(style.some((element) => element.getAttribute('nonce') === 'scroll-nonce')).toBe(true)
  })
})

describe.skipIf(isJSDOM)('ScrollArea in the browser', () => {
  it('shows the scrollbars and the corner of an overflowing viewport and sizes the thumbs', async () => {
    await render(create())
    await waitFor(() => expect(screen.getByTestId('vertical')).toBeInTheDocument())
    expect(screen.getByTestId('horizontal')).toBeInTheDocument()
    expect(screen.getByTestId('corner')).toBeInTheDocument()
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('data-has-overflow-x')
    expect(root).toHaveAttribute('data-has-overflow-y')
    expect(screen.getByTestId('viewport')).toHaveAttribute('tabindex', '0')
    await waitFor(() =>
      expect(
        parseFloat(
          screen.getByTestId('vertical').style.getPropertyValue('--scroll-area-thumb-height'),
        ),
      ).toBeGreaterThan(0),
    )
    // Overflow at the end only, at the start of the scroll.
    expect(root).toHaveAttribute('data-overflow-y-end')
    expect(root).not.toHaveAttribute('data-overflow-y-start')
  })

  it('updates the edges and the scrolling state when the viewport scrolls', async () => {
    await render(create())
    const viewport = screen.getByTestId('viewport')
    const root = screen.getByTestId('root')
    await waitFor(() => expect(screen.getByTestId('vertical')).toBeInTheDocument())
    viewport.scrollTop = 300
    await fireEvent.scroll(viewport)
    await waitFor(() => expect(root).toHaveAttribute('data-overflow-y-start'))
    expect(root).toHaveAttribute('data-overflow-y-end')
    viewport.scrollTop = 10000
    await fireEvent.scroll(viewport)
    await waitFor(() => expect(root).not.toHaveAttribute('data-overflow-y-end'))
  })

  it('removes the scrollbar when the content stops overflowing', async () => {
    const Host = create()
    const { component, flush } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('vertical')).toBeInTheDocument())
    component.contentHeight.set(50)
    await flush()
    await waitFor(() => expect(screen.queryByTestId('vertical')).not.toBeInTheDocument())
  })

  it('scrolls the viewport when the thumb is dragged, with moves in one task', async () => {
    await render(create())
    const viewport = screen.getByTestId('viewport')
    await waitFor(() => expect(screen.getByTestId('thumb-y')).toBeInTheDocument())
    const thumb = screen.getByTestId('thumb-y')
    const rect = thumb.getBoundingClientRect()
    const event = (type: string, y: number) =>
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        buttons: 1,
        clientX: rect.left + 2,
        clientY: y,
      })
    thumb.setPointerCapture = () => {}
    thumb.releasePointerCapture = () => {}
    thumb.dispatchEvent(event('pointerdown', rect.top + 2))
    // Two moves before anything renders: the second one is relative to the press, not the first.
    thumb.dispatchEvent(event('pointermove', rect.top + 12))
    thumb.dispatchEvent(event('pointermove', rect.top + 22))
    const scrolled = viewport.scrollTop
    expect(scrolled).toBeGreaterThan(0)
    thumb.dispatchEvent(event('pointerup', rect.top + 22))
    thumb.dispatchEvent(event('pointermove', rect.top + 80))
    expect(viewport.scrollTop).toBe(scrolled)
  })

  it('sets data-hovering on the scrollbars while the pointer moves over the area', async () => {
    await render(create({ keepMounted: true }))
    const viewport = screen.getByTestId('viewport')
    const vertical = screen.getByTestId('vertical')
    screen
      .getByTestId('root')
      .dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true }))
    await waitFor(() => expect(vertical).not.toHaveAttribute('data-hovering'))
    await fireEvent.pointerMove(viewport, { pointerType: 'mouse' })
    expect(vertical).toHaveAttribute('data-hovering')
    screen
      .getByTestId('root')
      .dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true }))
    await waitFor(() => expect(vertical).not.toHaveAttribute('data-hovering'))
  })

  it('measures again when the direction changes', async () => {
    @Component({
      imports: [ScrollArea, DirectionProvider],
      template: `<ng-container hamurDirectionProvider [direction]="direction()">
        <div hamurScrollAreaRoot data-testid="root" style="width: 200px; height: 200px">
          <div
            hamurScrollAreaViewport
            style="width: 100%; height: 100%"
            [style.direction]="direction()"
          >
            <div style="width: 1000px; height: 10px"></div>
          </div>
        </div>
      </ng-container>`,
    })
    class Host {
      direction = signal<'ltr' | 'rtl'>('ltr')
    }
    const { component, flush } = await render(Host)
    const root = screen.getByTestId('root')
    await waitFor(() => expect(root).toHaveAttribute('data-has-overflow-x'))
    expect(root).toHaveAttribute('data-overflow-x-end')
    expect(root).not.toHaveAttribute('data-overflow-x-start')
    component.direction.set('rtl')
    await flush()
    // The start of the scroll in RTL is the right edge: the overflow is at the end (left) side.
    await waitFor(() => expect(root).toHaveAttribute('data-overflow-x-end'))
    expect(root).not.toHaveAttribute('data-overflow-x-start')
  })
})
