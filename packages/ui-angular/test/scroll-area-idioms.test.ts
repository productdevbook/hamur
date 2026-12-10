import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ScrollArea, injectScrollAreaRootContext } from '../src/scroll-area'
import { render, screen } from './helpers'

const TEMPLATE = `
  <div hamurScrollAreaRoot #r="hamurScrollAreaRoot" class="own" [className]="cls" [styleFn]="style" data-testid="root" style="width: 200px; height: 200px">
    <div hamurScrollAreaViewport #v="hamurScrollAreaViewport" class="mine" [className]="cls" data-testid="viewport" style="width: 100%; height: 100%">
      <div hamurScrollAreaContent [className]="cls" data-testid="content">
        <div style="width: 1000px; height: 1000px"></div>
      </div>
    </div>
    <div hamurScrollAreaScrollbar orientation="vertical" [keepMounted]="true" [className]="cls" data-testid="vertical">
      <div hamurScrollAreaThumb [className]="cls" data-testid="thumb"></div>
    </div>
    <div hamurScrollAreaCorner [className]="cornerCls" data-testid="corner"></div>
    <span data-testid="state">{{ r.state().scrolling }}</span>
  </div>
`

describe('ScrollArea idioms', () => {
  it('applies className and styleFn to every part, with the scrollbar class before the author class', async () => {
    @Component({ selector: 'scroll-idioms-a', imports: [ScrollArea], template: TEMPLATE })
    class Host {
      cls = (state: { scrolling?: boolean }) => (state.scrolling ? 'scrolling' : 'idle')
      cornerCls = () => 'corner'
      style = () => ({ '--x': '1' })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'idle')
    expect(root.style.getPropertyValue('--x')).toBe('1')
    expect(root).toHaveAttribute('role', 'presentation')
    const viewport = screen.getByTestId('viewport')
    expect(viewport.className.startsWith('base-ui-disable-scrollbar')).toBe(true)
    expect(viewport).toHaveClass('mine', 'idle')
    expect(screen.getByTestId('content')).toHaveClass('idle')
    expect(screen.getByTestId('vertical')).toHaveClass('idle')
    expect(screen.getByTestId('vertical')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('vertical')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('thumb')).toHaveClass('idle')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('viewport').getAttribute('data-id')).toMatch(/-viewport$/)
    expect(screen.getByTestId('vertical').getAttribute('data-id')).toMatch(/-scrollbar$/)
  })

  it('exposes the root state and the context hook to a part inside it', async () => {
    @Component({ selector: 'scroll-reader', template: '{{ text }}' })
    class Reader {
      private readonly context = injectScrollAreaRootContext()
      get text() {
        const { x, y } = this.context.hiddenState()
        return `${x}-${y}-${this.context.hovering()}-${this.context.rootId.length > 0}`
      }
    }
    @Component({
      selector: 'scroll-idioms-b',
      imports: [ScrollArea, Reader],
      template: `<div hamurScrollAreaRoot><scroll-reader data-testid="reader" /></div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('reader')).toHaveTextContent('true-true-false-true')
  })

  it('throws for a thumb outside a scrollbar and a content outside a viewport', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      selector: 'scroll-idioms-c',
      imports: [ScrollArea],
      template: `<div hamurScrollAreaRoot><div hamurScrollAreaThumb></div></div>`,
    })
    class NoScrollbar {}
    @Component({
      selector: 'scroll-idioms-d',
      imports: [ScrollArea],
      template: `<div hamurScrollAreaRoot><div hamurScrollAreaContent></div></div>`,
    })
    class NoViewport {}
    try {
      await expect(render(NoScrollbar)).rejects.toThrow(
        'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
      )
      await expect(render(NoViewport)).rejects.toThrow(
        'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
      )
    } finally {
      error.mockRestore()
    }
  })

  it('takes the overflowEdgeThreshold as a number or per edge', async () => {
    const threshold = signal<number | { xStart: number }>(0)
    @Component({
      selector: 'scroll-idioms-e',
      imports: [ScrollArea],
      template: `<div hamurScrollAreaRoot [overflowEdgeThreshold]="threshold()" data-testid="root">
        <div hamurScrollAreaViewport><div hamurScrollAreaContent></div></div>
      </div>`,
    })
    class Host {
      threshold = threshold
    }
    const { flush } = await render(Host)
    threshold.set({ xStart: 8 })
    await flush()
    threshold.set(4)
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'presentation')
  })
})
