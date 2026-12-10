import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Carousel } from '../src/carousel'
import type { CarouselRootActions } from '../src/carousel'
import { flush, isJSDOM, render, screen } from './helpers'

describe('Carousel idioms', () => {
  it.skipIf(!isJSDOM)('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Carousel],
      template: `<div
        hamurCarouselRoot
        #r="hamurCarouselRoot"
        aria-label="Featured"
        [defaultValue]="1"
        orientation="vertical"
        data-testid="root"
      >
        <div hamurCarouselViewport data-testid="viewport">
          <div hamurCarouselSlide data-testid="a">One</div>
          <div hamurCarouselSlide data-testid="b">Two</div>
          <div hamurCarouselSlide>Three</div>
        </div>
        <button hamurCarouselPrevious></button>
        <button hamurCarouselNext></button>
        <div hamurCarouselTabList #l="hamurCarouselTabList">
          @for (page of l.pages(); track page.index) {
            <button hamurCarouselTab [page]="page.index"></button>
          }
        </div>
        <span hamurCarouselValue #val="hamurCarouselValue"></span>
        <output data-testid="out"
          >{{ r.state().orientation }}|{{ r.state().atStart }}|{{ r.state().playing }}|{{
            l.pages().length
          }}|{{ val.values().value }}|{{ val.values().page }}|{{ val.values().pageCount }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('out').textContent).toBe('vertical|false|false|3|1|1|3')
  })

  it.skipIf(!isJSDOM)(
    'keeps what the template wrote: static attributes, bindings, classes and styles',
    async () => {
      const color = signal('red')
      const label = signal('Cover')
      @Component({
        imports: [Carousel],
        template: `<div
          hamurCarouselRoot
          aria-label="Featured"
          class="a"
          [class.b]="true"
          [style.color]="color()"
          data-extra="x"
          [attr.data-bound]="color()"
          data-testid="root"
        >
          <div hamurCarouselViewport class="vp" data-testid="viewport" title="scroller">
            <div hamurCarouselSlide id="mine" [attr.aria-label]="label()" data-testid="slide">
              One
            </div>
            <div hamurCarouselSlide>Two</div>
          </div>
          <button hamurCarouselNext class="nx" data-testid="next" title="go"></button>
        </div>`,
      })
      class Host {
        color = color
        label = label
      }
      await render(Host)
      await flush()
      const root = screen.getByTestId('root')
      expect(root).toHaveClass('a', 'b')
      expect(root.style.color).toBe('red')
      expect(root).toHaveAttribute('data-extra', 'x')
      expect(root).toHaveAttribute('data-bound', 'red')
      expect(root).toHaveAttribute('aria-roledescription', 'carousel')
      color.set('blue')
      await flush()
      expect(root.style.color).toBe('blue')
      expect(root).toHaveAttribute('data-bound', 'blue')
      expect(screen.getByTestId('viewport')).toHaveClass('vp')
      expect(screen.getByTestId('viewport')).toHaveAttribute('title', 'scroller')
      const slide = screen.getByTestId('slide')
      expect(slide.id).toBe('mine')
      expect(slide).toHaveAttribute('aria-label', 'Cover')
      label.set('Next cover')
      await flush()
      expect(slide).toHaveAttribute('aria-label', 'Next cover')
      expect(screen.getByTestId('next')).toHaveClass('nx')
      expect(screen.getByTestId('next')).toHaveAttribute('title', 'go')
    },
  )

  it.skipIf(!isJSDOM)(
    'takes the function forms of class and style beside the template ones',
    async () => {
      @Component({
        imports: [Carousel],
        template: `<div
          hamurCarouselRoot
          aria-label="Featured"
          class="own"
          [className]="rootClass"
          [styleFn]="rootStyle"
          data-testid="root"
        >
          <div hamurCarouselViewport [className]="viewportClass" data-testid="viewport">
            <div hamurCarouselSlide [className]="slideClass" [styleFn]="slideStyle" data-testid="a">
              One
            </div>
            <div hamurCarouselSlide data-testid="b">Two</div>
          </div>
          <button hamurCarouselNext [className]="controlClass" data-testid="next"></button>
          <span hamurCarouselValue [className]="valueClass" data-testid="value"></span>
        </div>`,
      })
      class Host {
        rootClass = (state: { orientation: string }) => `o-${state.orientation}`
        rootStyle = (state: { atStart: boolean }) => ({ opacity: state.atStart ? '0.5' : '1' })
        viewportClass = (state: { orientation: string }) => `v-${state.orientation}`
        slideClass = (state: { active: boolean }) => (state.active ? 'on' : 'off')
        slideStyle = (state: { index: number }) => ({ order: String(state.index + 1) })
        controlClass = (state: { disabled: boolean }) => (state.disabled ? 'dim' : 'live')
        valueClass = (state: { page: number }) => `page-${state.page}`
      }
      await render(Host)
      await flush()
      expect(screen.getByTestId('root')).toHaveClass('own', 'o-horizontal')
      expect(screen.getByTestId('root')).toHaveStyle({ opacity: '0.5' })
      expect(screen.getByTestId('viewport')).toHaveClass('v-horizontal')
      expect(screen.getByTestId('a')).toHaveClass('on')
      expect(screen.getByTestId('a')).toHaveStyle({ order: '1' })
      expect(screen.getByTestId('next')).toHaveClass('live')
      expect(screen.getByTestId('value')).toHaveClass('page-0')
    },
  )

  it.skipIf(!isJSDOM)(
    'reads boolean, number and string inputs as attributes and bindings',
    async () => {
      @Component({
        imports: [Carousel],
        template: `<div
          hamurCarouselRoot
          aria-label="Featured"
          defaultValue="2"
          orientation="vertical"
          loop
          slidesPerMove="1"
          data-testid="root"
        >
          <button hamurCarouselPrevious disabled data-testid="prev"></button>
          <button hamurCarouselNext [disabled]="false" data-testid="next"></button>
          <div hamurCarouselViewport>
            <div hamurCarouselSlide>One</div>
            <div hamurCarouselSlide>Two</div>
            <div hamurCarouselSlide>Three</div>
          </div>
          <div hamurCarouselTabList activateOnFocus [loopFocus]="false">
            <button hamurCarouselTab page="1" data-testid="tab1"></button>
            <button hamurCarouselTab [page]="2" disabled data-testid="tab2"></button>
          </div>
        </div>`,
      })
      class Host {}
      await render(Host)
      await flush()
      expect(screen.getByTestId('root')).toHaveAttribute('data-orientation', 'vertical')
      expect(screen.getByTestId('prev')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByTestId('tab1')).toHaveAttribute('data-index', '1')
      expect(screen.getByTestId('tab2')).toHaveAttribute('data-index', '2')
      expect(screen.getByTestId('tab2')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByTestId('tab2')).toHaveAttribute('aria-selected', 'true')
    },
  )

  it.skipIf(!isJSDOM)(
    'emits the outputs, fills actionsRef and takes labels, a Viewport id and a TabList children function',
    async () => {
      const changed = vi.fn()
      const complete = vi.fn()
      const playing = vi.fn()
      const actions: { current: CarouselRootActions | null } = { current: null }
      @Component({
        imports: [Carousel],
        template: `<div
          hamurCarouselRoot
          aria-label="Featured"
          scrollBehavior="instant"
          [autoplay]="true"
          [actionsRef]="actions"
          [labels]="{ next: 'Weiter' }"
          (valueChange)="changed($event)"
          (valueChangeComplete)="complete($event)"
          (playingChange)="playing($event)"
        >
          <button hamurCarouselNext data-testid="next"></button>
          <div hamurCarouselViewport id="my-viewport" data-testid="viewport">
            <div hamurCarouselSlide>One</div>
            <div hamurCarouselSlide>Two</div>
            <div hamurCarouselSlide>Three</div>
          </div>
          <div hamurCarouselTabList [children]="tabs" data-testid="tabs"></div>
          <span hamurCarouselValue [children]="text" data-testid="text"></span>
        </div>`,
      })
      class Host {
        changed = changed
        complete = complete
        playing = playing
        actions = actions
        tabs = (page: { index: number }) => `P${page.index}`
        text = (state: { page: number; pageCount: number }) => `${state.page}/${state.pageCount}`
      }
      await render(Host)
      await flush()
      expect(screen.getByTestId('next')).toHaveAttribute('aria-label', 'Weiter')
      expect(screen.getByTestId('viewport').id).toBe('my-viewport')
      expect(screen.getByTestId('next')).toHaveAttribute('aria-controls', 'my-viewport')
      expect(screen.getByTestId('text').textContent).toBe('0/3')
      expect(screen.getByTestId('tabs').textContent).toBe('P0P1P2')
      expect(actions.current).not.toBe(null)
      actions.current!.scrollTo(2)
      await flush()
      expect(changed).toHaveBeenCalledTimes(1)
      expect(changed.mock.calls[0][0].value).toBe(2)
      expect(changed.mock.calls[0][0].details.reason).toBe('imperative-action')
      expect(screen.getByTestId('text').textContent).toBe('2/3')
      actions.current!.stop()
      await flush()
      expect(playing.mock.calls[0][0].playing).toBe(false)
    },
  )

  it('refuses a part outside its Root with the Root-context message', async () => {
    @Component({
      imports: [Carousel],
      template: `<div hamurCarouselSlide></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/CarouselRootContext is missing/)
  })
})
