import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Marquee } from '../src/marquee'
import type { MarqueeRootActions } from '../src/marquee'
import { flush, isJSDOM, render, screen } from './helpers'

describe('Marquee idioms', () => {
  it.skipIf(!isJSDOM)('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Marquee],
      template: `<div
        hamurMarqueeRoot
        #r="hamurMarqueeRoot"
        aria-label="Partners"
        orientation="vertical"
        data-testid="root"
      >
        <button hamurMarqueePlayControl data-testid="control"></button>
        <div hamurMarqueeViewport data-testid="viewport">
          <ng-template hamurMarqueeContent let-props="props">
            <ul [hamurMarqueeContentElement]="props">
              <li>Partner</li>
            </ul>
          </ng-template>
        </div>
        <output data-testid="out"
          >{{ r.state().playing }}|{{ r.state().orientation }}|{{ r.state().reverse }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('role', 'marquee')
    expect(screen.getByTestId('out').textContent).toBe('true|vertical|false')
  })

  it.skipIf(!isJSDOM)(
    'keeps what the template wrote: static attributes, bindings, classes and styles',
    async () => {
      const color = signal('red')
      @Component({
        imports: [Marquee],
        template: `<div
          hamurMarqueeRoot
          aria-label="Partners"
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <button hamurMarqueePlayControl class="ctl" title="toggle" data-testid="control"></button>
          <div hamurMarqueeViewport class="vp" title="clip" data-testid="viewport">
            <ng-template hamurMarqueeContent let-props="props">
              <ul
                [hamurMarqueeContentElement]="props"
                class="content"
                data-own="y"
                data-testid="content"
              >
                <li>Partner</li>
              </ul>
            </ng-template>
          </div>
        </div>`,
      })
      class Host {
        color = color
      }
      await render(Host)
      await flush()
      const root = screen.getByTestId('root')
      expect(root).toHaveClass('a', 'b')
      expect(root.style.color).toBe('red')
      expect(root).toHaveAttribute('data-extra', 'x')
      expect(root).toHaveAttribute('data-bound', 'red')
      expect(root).toHaveAttribute('aria-live', 'off')
      color.set('blue')
      await flush()
      expect(root.style.color).toBe('blue')
      expect(root).toHaveAttribute('data-bound', 'blue')
      expect(screen.getByTestId('control')).toHaveClass('ctl')
      expect(screen.getByTestId('control')).toHaveAttribute('title', 'toggle')
      expect(screen.getByTestId('viewport')).toHaveClass('vp')
      expect(screen.getByTestId('viewport')).toHaveAttribute('title', 'clip')
      expect(screen.getByTestId('content')).toHaveClass('content')
      expect(screen.getByTestId('content')).toHaveAttribute('data-own', 'y')
      expect(screen.getByTestId('content')).toHaveAttribute('data-index', '0')
    },
  )

  it.skipIf(!isJSDOM)(
    'takes the function forms of class and style beside the template ones',
    async () => {
      @Component({
        imports: [Marquee],
        template: `<div
          hamurMarqueeRoot
          aria-label="Partners"
          class="own"
          [className]="rootClass"
          [styleFn]="rootStyle"
          data-testid="root"
        >
          <button hamurMarqueePlayControl [className]="rootClass" data-testid="control"></button>
          <div hamurMarqueeViewport [className]="rootClass" data-testid="viewport">
            <ng-template hamurMarqueeContent let-props="props">
              <ul
                [hamurMarqueeContentElement]="props"
                [className]="rootClass"
                data-testid="content"
              >
                <li>Partner</li>
              </ul>
            </ng-template>
          </div>
        </div>`,
      })
      class Host {
        rootClass = (state: { playing: boolean }) => (state.playing ? 'moving' : 'still')
        rootStyle = (state: { orientation: string }) => ({
          order: state.orientation === 'horizontal' ? '1' : '2',
        })
      }
      await render(Host)
      await flush()
      expect(screen.getByTestId('root')).toHaveClass('own', 'moving')
      expect(screen.getByTestId('root')).toHaveStyle({ order: '1' })
      expect(screen.getByTestId('control')).toHaveClass('moving')
      expect(screen.getByTestId('viewport')).toHaveClass('moving')
      expect(screen.getByTestId('content')).toHaveClass('moving')
    },
  )

  it.skipIf(!isJSDOM)('reads boolean and number inputs as attributes and as bindings', async () => {
    @Component({
      imports: [Marquee],
      template: `<div
          hamurMarqueeRoot
          aria-label="Partners"
          orientation="vertical"
          reverse
          speed="80"
          [loopCount]="2"
          [defaultPlaying]="false"
          data-testid="root"
        >
          <button hamurMarqueePlayControl data-testid="control"></button>
        </div>
        <div hamurMarqueeRoot aria-label="Other" overflowOnly data-testid="other">
          <button hamurMarqueePlayControl data-testid="other-control"></button>
        </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(root).toHaveAttribute('data-reverse')
    expect(root).not.toHaveAttribute('data-playing')
    expect(screen.getByTestId('control')).toHaveAttribute('aria-label', 'Start scrolling')
    expect(screen.getByTestId('other-control')).toHaveAttribute('aria-disabled', 'true')
  })

  it.skipIf(!isJSDOM)('emits playingChange, fills actionsRef and takes labels', async () => {
    const playing = vi.fn()
    const actions: { current: MarqueeRootActions | null } = { current: null }
    @Component({
      imports: [Marquee],
      template: `<div
          hamurMarqueeRoot
          aria-label="Partners"
          [actionsRef]="actions"
          [labels]="{ pause: 'Anhalten', play: 'Abspielen' }"
          (playingChange)="playing($event)"
        >
          <button hamurMarqueePlayControl data-testid="control"></button>
        </div>
        <div hamurMarqueeRoot aria-label="Named">
          <button hamurMarqueePlayControl data-testid="named">Visible name</button>
        </div>`,
    })
    class Host {
      playing = playing
      actions = actions
    }
    const { user } = await render(Host)
    await flush()
    expect(screen.getByTestId('control')).toHaveAttribute('aria-label', 'Anhalten')
    expect(screen.getByTestId('named')).not.toHaveAttribute('aria-label')
    expect(actions.current).not.toBe(null)
    expect(typeof actions.current!.pause).toBe('function')
    await user.click(screen.getByTestId('control'))
    await flush()
    expect(playing.mock.calls[0][0].playing).toBe(false)
    expect(playing.mock.calls[0][0].details.reason).toBe('trigger-press')
    expect(screen.getByTestId('control')).toHaveAttribute('aria-label', 'Abspielen')
  })

  it('renders a part outside its Root without throwing', async () => {
    @Component({
      imports: [Marquee],
      template: `<button hamurMarqueePlayControl data-testid="loose">Loose</button>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('loose').textContent).toBe('Loose')
  })
})
