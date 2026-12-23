// @vitest-environment jsdom
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  getCarouselModel,
  getInitialCarouselRotationState,
  reduceCarouselRotation,
} from '@hamur/ui-core'
import type {
  CarouselLayout,
  CarouselModel,
  CarouselRotationEvent,
  CarouselRotationState,
} from '@hamur/ui-core'
import {
  CarouselController,
  getCarouselAutoplayControlProps,
  getCarouselEdges,
  getCarouselPrehydrationScript,
  getCarouselSlideProps,
  getCarouselTabProps,
  getCarouselViewportProps,
} from '../src'
import type { CarouselControllerParams, CarouselView } from '../src/carousel'

/**
 * The DOM glue of Carousel without a framework. jsdom has no layout, so each Viewport and slide
 * reports the sizes of a row of equal slides, and `scrollTo` moves `scrollLeft` (negative in RTL,
 * as browsers do). A small adapter holds the value, the measured layout and the rotation state,
 * and calls `sync()` after each change as a render would. The neutral suites cover the same paths
 * in Chromium through every adapter.
 */

const controllers: CarouselController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Options {
  count?: number
  viewport?: number
  slide?: number
  value?: number
  rtl?: boolean
  loop?: boolean
  autoplay?: boolean
  mouseDrag?: boolean
  scrollEnd?: boolean
  cancel?: boolean
  controlled?: boolean
  scrollBehavior?: 'smooth' | 'instant'
}

function stubBox(element: HTMLElement, box: () => { left: number; width: number }) {
  element.getBoundingClientRect = () => {
    const { left, width } = box()
    return {
      left,
      right: left + width,
      width,
      top: 0,
      bottom: 100,
      height: 100,
      x: left,
      y: 0,
    } as DOMRect
  }
}

function setup(options: Options = {}) {
  const count = options.count ?? 5
  const viewportSize = options.viewport ?? 200
  const slideSize = options.slide ?? 200
  const rtl = options.rtl ?? false

  const root = document.createElement('div')
  const viewport = document.createElement('div')
  root.append(viewport)
  document.body.append(root)
  let scroll = 0
  const max = Math.max(0, count * slideSize - viewportSize)
  Object.defineProperty(viewport, 'scrollLeft', {
    configurable: true,
    get: () => scroll,
    set: (next: number) => {
      scroll = rtl ? Math.min(0, Math.max(-max, next)) : Math.max(0, Math.min(max, next))
    },
  })
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: viewportSize })
  Object.defineProperty(viewport, 'scrollWidth', { configurable: true, value: count * slideSize })
  if (options.scrollEnd) {
    Object.defineProperty(viewport, 'onscrollend', {
      configurable: true,
      value: null,
      writable: true,
    })
  }
  const scrollTo = vi.fn((to: ScrollToOptions) => {
    viewport.scrollLeft = to.left ?? 0
  })
  viewport.scrollTo = scrollTo as unknown as typeof viewport.scrollTo
  stubBox(viewport, () => ({ left: 0, width: viewportSize }))
  const slides = Array.from({ length: count }, (_, index) => {
    const slide = document.createElement('div')
    const button = document.createElement('button')
    button.textContent = `Action ${index + 1}`
    slide.append(button)
    viewport.append(slide)
    stubBox(slide, () => ({
      left: rtl ? viewportSize - (index + 1) * slideSize - scroll : index * slideSize - scroll,
      width: slideSize,
    }))
    return slide
  })

  let value = options.value ?? 0
  let layout: CarouselLayout | null = null
  let view: CarouselView = { offset: 0, inView: null }
  let rotation: CarouselRotationState = getInitialCarouselRotationState(true)
  const state = { scrolling: false, dragging: false, focusedSlide: -1 }
  const onValueChange = vi.fn()
  const onValueChangeComplete = vi.fn()
  const onPlayingChange = vi.fn()
  let model: CarouselModel = build()

  function build() {
    return getCarouselModel({
      value,
      slideCount: count,
      layout,
      align: 'start',
      slidesPerMove: 'auto',
      loop: options.loop ?? false,
    })
  }

  const params = (): CarouselControllerParams => ({
    model,
    orientation: 'horizontal',
    rtl,
    scrollBehavior: options.scrollBehavior ?? 'smooth',
    snapType: 'mandatory',
    mouseDrag: options.mouseDrag ?? false,
    autoplay: options.autoplay ?? false,
    autoplayInterval: 1000,
    rotation,
    commit(next, details) {
      onValueChange(next, details)
      if (options.cancel) {
        details.cancel()
      }
      if (!details.isCanceled && !options.controlled) {
        value = next
        render()
      }
    },
    complete: onValueChangeComplete,
    dispatchRotation(event: CarouselRotationEvent, nativeEvent?: Event) {
      const result = reduceCarouselRotation(rotation, event)
      rotation = result.state
      if (result.change) {
        onPlayingChange(result.change.playing, result.change.reason, nativeEvent)
      }
      render()
    },
    setLayout(next) {
      layout = next
      render()
    },
    setView(next) {
      view = next
      render()
    },
    setScrolling(next) {
      state.scrolling = next
    },
    setDragging(next) {
      state.dragging = next
    },
    setFocusedSlide(next) {
      state.focusedSlide = next
    },
  })
  const controller = new CarouselController(params)
  controllers.push(controller)
  let rendering = false
  let pending = false

  function render() {
    if (rendering) {
      pending = true
      return
    }
    rendering = true
    do {
      pending = false
      model = build()
      controller.sync()
    } while (pending)
    rendering = false
  }

  controller.setRootElement(root)
  controller.setViewportElement(viewport)
  controller.connect()
  controller.setSlideElements(slides)
  render()

  return {
    root,
    viewport,
    slides,
    controller,
    scrollTo,
    state,
    onValueChange,
    onValueChangeComplete,
    onPlayingChange,
    get model() {
      return model
    },
    get view() {
      return view
    },
    get rotation() {
      return rotation
    },
    /** A user scroll to `left`, then its `scroll` event. */
    userScroll(left: number) {
      viewport.scrollLeft = left
      viewport.dispatchEvent(new Event('scroll'))
    },
    scrollEnd() {
      viewport.dispatchEvent(new Event('scrollend'))
    },
  }
}

function pointer(type: string, clientX: number, timeStamp: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0 })
  Object.defineProperties(event, {
    buttons: { value: type === 'pointermove' ? 1 : 0 },
    pointerId: { value: 1 },
    pointerType: { value: 'mouse' },
    timeStamp: { value: timeStamp },
  })
  return event
}

function tabs(carousel: ReturnType<typeof setup>, count: number) {
  return Array.from({ length: count }, (_, page) => {
    const tab = document.createElement('button')
    carousel.root.append(tab)
    carousel.controller.setTabElement(page, tab, false)
    return tab
  })
}

function key(target: HTMLElement, name: string) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  Object.defineProperty(event, 'target', { value: target })
  return event
}

const model = (layout: CarouselLayout | null = null, value = 0) =>
  getCarouselModel({
    value,
    slideCount: 3,
    layout,
    align: 'start',
    slidesPerMove: 2,
    loop: false,
  })

function drag(carousel: ReturnType<typeof setup>, distances: number[]) {
  carousel.viewport.setPointerCapture = vi.fn()
  carousel.viewport.hasPointerCapture = vi.fn(() => false)
  carousel.slides[0].dispatchEvent(pointer('pointerdown', 150, 100))
  distances.forEach((distance, index) => {
    carousel.viewport.dispatchEvent(pointer('pointermove', 150 - distance, 116 + index * 16))
  })
}

const reasons = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[1].reason)

describe('CarouselController', () => {
  describe('measurement', () => {
    it('measures the slides into core layout and pages', () => {
      const carousel = setup({ count: 7, viewport: 300, slide: 100 })
      expect(carousel.controller.readLayout()).toEqual({
        clientSize: 300,
        scrollSize: 700,
        slides: [0, 100, 200, 300, 400, 500, 600].map((offset) => ({ offset, size: 100 })),
      })
      expect(carousel.model.pages.map((page) => [page.start, page.end, page.position])).toEqual([
        [0, 2, 0],
        [3, 5, 300],
        [6, 6, 400],
      ])
    })

    it('measures from the scroll start edge in RTL', () => {
      const carousel = setup({ count: 3, rtl: true })
      carousel.viewport.scrollLeft = -200
      expect(carousel.controller.readLayout()?.slides).toEqual([
        { offset: 0, size: 200 },
        { offset: 200, size: 200 },
        { offset: 400, size: 200 },
      ])
    })

    it('has no layout while the Viewport has no size', () => {
      const carousel = setup()
      Object.defineProperty(carousel.viewport, 'clientWidth', { configurable: true, value: 0 })
      expect(carousel.controller.readLayout()).toBe(null)
    })

    it('publishes which slides are in view', () => {
      const carousel = setup({ count: 5, viewport: 250, slide: 100 })
      expect(carousel.view.inView).toEqual([true, true, true, false, false])
    })
  })

  describe('scrolling to the value', () => {
    it('scrolls to the initial slide instantly, without onValueChangeComplete', () => {
      const carousel = setup({ value: 2 })
      expect(carousel.scrollTo).toHaveBeenCalledTimes(1)
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'instant' })
      expect(carousel.onValueChangeComplete).not.toHaveBeenCalled()
    })

    it('scrolls smoothly to a new value and completes at scrollend', () => {
      const carousel = setup({ scrollEnd: true })
      carousel.controller.press('next')
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
      expect(reasons(carousel.onValueChange)).toEqual(['next-press'])
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'smooth' })
      expect(carousel.state.scrolling).toBe(true)
      expect(carousel.onValueChangeComplete).not.toHaveBeenCalled()
      carousel.viewport.dispatchEvent(new Event('scroll'))
      carousel.scrollEnd()
      expect(carousel.state.scrolling).toBe(false)
      expect(carousel.onValueChangeComplete).toHaveBeenCalledWith(1)
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
    })

    it('scrolls instantly under prefers-reduced-motion: reduce', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
      }))
      const carousel = setup()
      carousel.controller.press('next')
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'instant' })
      expect(carousel.onValueChangeComplete).toHaveBeenCalledWith(1)
    })

    it('scrolls to negative offsets in RTL', () => {
      const carousel = setup({ rtl: true, scrollBehavior: 'instant' })
      carousel.controller.press('next')
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: -200, behavior: 'instant' })
      expect(carousel.view.inView).toEqual([false, true, false, false, false])
    })

    it('neither changes the value nor scrolls when a press is canceled', () => {
      const carousel = setup({ cancel: true })
      carousel.controller.press('next')
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
      expect(carousel.model.value).toBe(0)
      expect(carousel.scrollTo).not.toHaveBeenCalled()
    })

    it('does nothing on Next at the last page without loop', () => {
      const carousel = setup({ count: 2, value: 1 })
      carousel.controller.press('next')
      expect(carousel.onValueChange).not.toHaveBeenCalled()
    })

    it('goes from the last page to the first with loop', () => {
      const carousel = setup({ count: 2, value: 1, loop: true })
      carousel.controller.press('next')
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(0)
    })
  })

  describe('user scroll', () => {
    it('settles into one change with reason scroll at scrollend', () => {
      const carousel = setup({ scrollEnd: true })
      carousel.userScroll(300)
      carousel.userScroll(400)
      expect(carousel.state.scrolling).toBe(true)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      carousel.scrollEnd()
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(2)
      expect(reasons(carousel.onValueChange)).toEqual(['scroll'])
      expect(carousel.onValueChange.mock.calls[0][1].page).toBe(2)
      expect(carousel.onValueChange.mock.calls[0][1].pageCount).toBe(5)
      expect(carousel.onValueChangeComplete).toHaveBeenCalledWith(2)
    })

    it('settles 100 ms after the last scroll event without scrollend', () => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onscrollend')
      Reflect.deleteProperty(HTMLElement.prototype, 'onscrollend')
      onTestFinished(() => {
        if (descriptor) {
          Object.defineProperty(HTMLElement.prototype, 'onscrollend', descriptor)
        }
      })
      vi.useFakeTimers()
      const carousel = setup()
      carousel.userScroll(200)
      vi.advanceTimersByTime(99)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      carousel.userScroll(200)
      vi.advanceTimersByTime(99)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(1)
    })

    it('scrolls back when a controlled value does not follow', async () => {
      const carousel = setup({ controlled: true, scrollEnd: true, scrollBehavior: 'instant' })
      carousel.userScroll(400)
      carousel.scrollEnd()
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(2)
      expect(carousel.scrollTo).not.toHaveBeenCalled()
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve())
      })
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' })
    })

    it('ignores the late scroll event of its own instant scroll', () => {
      const carousel = setup({ scrollEnd: true, scrollBehavior: 'instant' })
      carousel.controller.press('next')
      expect(carousel.onValueChangeComplete).toHaveBeenCalledWith(1)
      carousel.viewport.dispatchEvent(new Event('scroll'))
      expect(carousel.state.scrolling).toBe(false)
    })
  })

  describe('a replaced Viewport', () => {
    it.each([{ moved: 'scrolled' }, { moved: 'dragged' }])(
      'ends the scroll of one the user $moved and shows the value',
      ({ moved }) => {
        const carousel = setup({ mouseDrag: true, scrollEnd: true, autoplay: true })
        if (moved === 'dragged') drag(carousel, [100])
        else carousel.userScroll(100)
        expect(carousel.state.scrolling).toBe(true)
        expect(carousel.state.dragging).toBe(moved === 'dragged')
        const next = document.createElement('div')
        for (const name of ['clientWidth', 'scrollWidth', 'scrollLeft'] as const) {
          Object.defineProperty(next, name, { get: () => carousel.viewport[name] })
        }
        const scrollTo = vi.fn((to: ScrollToOptions) => {
          carousel.viewport.scrollLeft = to.left ?? 0
        })
        next.scrollTo = scrollTo as unknown as typeof next.scrollTo
        stubBox(next, () => ({ left: 0, width: 200 }))
        carousel.controller.setViewportElement(next)
        carousel.controller.sync()
        expect(carousel.state).toMatchObject({ scrolling: false, dragging: false })
        expect(carousel.rotation.dragging).toBe(false)
        expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'instant' })
      },
    )
  })

  describe('mouse drag', () => {
    it('scrolls with the pointer, without snapping, and settles on a snap with reason drag', () => {
      const carousel = setup({ mouseDrag: true, scrollEnd: true, scrollBehavior: 'instant' })
      drag(carousel, [20, 80, 140])
      expect(carousel.viewport.scrollLeft).toBe(140)
      expect(carousel.viewport.style.scrollSnapType).toBe('none')
      expect(carousel.state.dragging).toBe(true)
      carousel.viewport.dispatchEvent(pointer('pointermove', 10, 700))
      carousel.viewport.dispatchEvent(pointer('pointerup', 10, 710))
      expect(carousel.viewport.style.scrollSnapType).toBe('x mandatory')
      expect(carousel.state.dragging).toBe(false)
      expect(carousel.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'instant' })
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(1)
      expect(reasons(carousel.onValueChange)).toEqual(['drag'])
    })

    it('projects the release velocity to pick the snap', () => {
      const carousel = setup({ mouseDrag: true, scrollEnd: true, scrollBehavior: 'instant' })
      drag(carousel, [20, 40, 60])
      carousel.viewport.dispatchEvent(pointer('pointerup', 90, 150))
      expect(carousel.viewport.scrollLeft).toBe(200)
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(1)
    })

    it('cancels the click after a drag longer than 10px, and not after a press', () => {
      const carousel = setup({ mouseDrag: true, scrollEnd: true, scrollBehavior: 'instant' })
      const link = carousel.slides[0].querySelector('button')!
      carousel.viewport.setPointerCapture = vi.fn()
      carousel.viewport.hasPointerCapture = vi.fn(() => false)
      link.dispatchEvent(pointer('pointerdown', 150, 100))
      carousel.viewport.dispatchEvent(pointer('pointerup', 150, 110))
      expect(link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))).toBe(
        true,
      )

      drag(carousel, [20])
      carousel.viewport.dispatchEvent(pointer('pointerup', 130, 700))
      expect(link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))).toBe(
        false,
      )
      expect(link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))).toBe(
        true,
      )
    })

    it('stops cancelling clicks once disposed, also after the Viewport was unset', () => {
      const carousel = setup({ mouseDrag: true, scrollEnd: true, scrollBehavior: 'instant' })
      const link = carousel.slides[0].querySelector('button')!
      carousel.viewport.setPointerCapture = vi.fn()
      carousel.viewport.hasPointerCapture = vi.fn(() => false)
      drag(carousel, [20])
      carousel.viewport.dispatchEvent(pointer('pointerup', 130, 700))
      carousel.controller.setViewportElement(null)
      carousel.controller.dispose()
      expect(link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))).toBe(
        true,
      )
    })

    it('ignores a mouse drag without mouseDrag', () => {
      const carousel = setup()
      drag(carousel, [20, 80])
      expect(carousel.viewport.scrollLeft).toBe(0)
      expect(carousel.state.dragging).toBe(false)
    })
  })

  describe('focus', () => {
    it('reports the slide that holds focus', () => {
      const carousel = setup()
      const button = carousel.slides[1].querySelector('button')!
      button.focus()
      expect(carousel.state.focusedSlide).toBe(1)
      button.blur()
      expect(carousel.state.focusedSlide).toBe(-1)
    })
  })

  describe('TabList keys', () => {
    it('moves focus and selects with reason keyboard, wrapping', () => {
      const carousel = setup({ count: 3 })
      const list = tabs(carousel, 3)
      const options = { activateOnFocus: true, loopFocus: true }
      carousel.controller.handleTabListKeyDown(key(list[0], 'ArrowLeft'), options)
      expect(document.activeElement).toBe(list[2])
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(2)
      expect(reasons(carousel.onValueChange)).toEqual(['keyboard'])
    })

    it('mirrors the arrows in RTL', () => {
      const carousel = setup({ count: 3, rtl: true })
      const list = tabs(carousel, 3)
      carousel.controller.handleTabListKeyDown(key(list[0], 'ArrowLeft'), {
        activateOnFocus: true,
        loopFocus: true,
      })
      expect(document.activeElement).toBe(list[1])
    })

    it('moves focus without selecting with activateOnFocus off', () => {
      const carousel = setup({ count: 3 })
      const list = tabs(carousel, 3)
      const event = key(list[0], 'End')
      carousel.controller.handleTabListKeyDown(event, { activateOnFocus: false, loopFocus: true })
      expect(document.activeElement).toBe(list[2])
      expect(event.defaultPrevented).toBe(true)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
    })

    it('selects a pressed page with reason item-press', () => {
      const carousel = setup({ count: 3 })
      carousel.controller.selectPage(2, 'item-press')
      expect(carousel.onValueChange.mock.calls[0][0]).toBe(2)
      expect(reasons(carousel.onValueChange)).toEqual(['item-press'])
    })
  })

  describe('rotation', () => {
    it('advances every interval with reason autoplay and stops after the last page', () => {
      vi.useFakeTimers()
      const carousel = setup({ count: 2, autoplay: true, scrollBehavior: 'instant' })
      vi.advanceTimersByTime(999)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(reasons(carousel.onValueChange)).toEqual(['autoplay'])
      vi.advanceTimersByTime(1000)
      expect(carousel.onPlayingChange).toHaveBeenCalledWith(false, 'autoplay', undefined)
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
    })

    it('keeps the remaining time across a hover', () => {
      vi.useFakeTimers()
      const carousel = setup({ autoplay: true, scrollBehavior: 'instant' })
      vi.advanceTimersByTime(400)
      carousel.root.dispatchEvent(new Event('pointerenter'))
      expect(carousel.rotation.hovered).toBe(true)
      vi.advanceTimersByTime(5000)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      carousel.root.dispatchEvent(new Event('pointerleave'))
      vi.advanceTimersByTime(599)
      expect(carousel.onValueChange).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(carousel.onValueChange).toHaveBeenCalledTimes(1)
      expect(carousel.onPlayingChange).not.toHaveBeenCalled()
    })

    it('stops on keyboard focus in, not on the focus of a pointer press', () => {
      const carousel = setup({ autoplay: true })
      const button = carousel.slides[0].querySelector('button')!
      button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      button.focus()
      expect(carousel.onPlayingChange).not.toHaveBeenCalled()
      document.dispatchEvent(new Event('pointerup'))
      button.blur()
      button.focus()
      expect(carousel.onPlayingChange).toHaveBeenCalledWith(false, 'focus-in', expect.anything())
    })

    it('holds rotation while the page is hidden', () => {
      const carousel = setup({ autoplay: true })
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
      expect(carousel.rotation.hidden).toBe(true)
      Reflect.deleteProperty(document, 'visibilityState')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(carousel.rotation.hidden).toBe(false)
    })

    it('stops with the reason of a user navigation', () => {
      const carousel = setup({ autoplay: true })
      carousel.controller.press('next')
      expect(carousel.onPlayingChange).toHaveBeenCalledWith(false, 'next-press', undefined)
    })

    it('stops at mount under prefers-reduced-motion: reduce, reason initial', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
      }))
      const carousel = setup({ autoplay: true })
      carousel.controller.applyReducedMotion()
      expect(carousel.onPlayingChange).toHaveBeenCalledWith(false, 'initial', undefined)
    })
  })

  describe('development warnings', () => {
    it('warns once after a tick when the Root has no name, not when it has one', () => {
      vi.useFakeTimers()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const carousel = setup()
      carousel.controller.checkName(true)
      vi.advanceTimersByTime(1)
      expect(warn).not.toHaveBeenCalled()
      carousel.controller.checkName(false)
      vi.advanceTimersByTime(1)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0][0]).toContain('Carousel')
    })

    it('warns when autoplay has no AutoplayControl', () => {
      vi.useFakeTimers()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const carousel = setup()
      carousel.controller.checkAutoplayControl(true, true)
      vi.advanceTimersByTime(1)
      expect(warn).not.toHaveBeenCalled()
      carousel.controller.checkAutoplayControl(true, false)
      vi.advanceTimersByTime(1)
      expect(warn.mock.calls[0][0]).toContain('AutoplayControl')
    })
  })

  it('detaches its listeners on dispose', () => {
    const carousel = setup({ scrollEnd: true })
    carousel.controller.dispose()
    carousel.userScroll(400)
    carousel.scrollEnd()
    expect(carousel.onValueChange).not.toHaveBeenCalled()
  })
})

describe('props', () => {
  it('makes the Viewport the scroller on its axis, without snapping while dragging', () => {
    const base = { id: 'v', orientation: 'vertical' as const, snapType: 'mandatory' as const }
    expect(
      getCarouselViewportProps({ ...base, dragging: false, scrolling: true, ariaLive: 'off' }),
    ).toMatchObject({
      'aria-live': 'off',
      'aria-busy': 'true',
      style: { overflowY: 'auto', scrollSnapType: 'y mandatory', overscrollBehaviorY: 'contain' },
    })
    expect(
      getCarouselViewportProps({ ...base, dragging: true, scrolling: false, ariaLive: 'polite' })
        .style.scrollSnapType,
    ).toBe('none')
  })

  it('names a slide "N of M" with the role description, or makes it a tab panel', () => {
    const group = getCarouselSlideProps({
      index: 1,
      model: model(),
      align: 'start',
      tabPanel: false,
      named: false,
    })
    expect(group).toMatchObject({
      role: 'group',
      'aria-roledescription': 'slide',
      'aria-label': '2 of 3',
      style: { scrollSnapAlign: undefined },
    })
    const panel = getCarouselSlideProps({
      index: 2,
      model: model(),
      align: 'start',
      tabPanel: true,
      named: true,
    })
    expect(panel.role).toBe('tabpanel')
    expect(panel['aria-roledescription']).toBe(undefined)
    expect(panel['aria-label']).toBe(undefined)
    expect(panel.style.scrollSnapAlign).toBe('start')
  })

  it('names the AutoplayControl by what pressing it does, without aria-pressed', () => {
    const { labels } = model()
    const name = (playing: boolean, named = false) =>
      getCarouselAutoplayControlProps({ labels, playing, viewportId: 'v', named })
    expect(name(true)['aria-label']).toBe('Stop automatic slide show')
    expect(name(false)['aria-label']).toBe('Start automatic slide show')
    expect(name(false, true)['aria-label']).toBe(undefined)
    expect(name(true)).not.toHaveProperty('aria-pressed')
  })

  it('points a tab at the slides of its page', () => {
    const props = getCarouselTabProps({
      page: model().pages[0],
      labels: model().labels,
      active: true,
      tabStop: true,
      slideIds: ['a', 'b', 'c'],
      named: false,
    })
    expect(props).toMatchObject({
      role: 'tab',
      'aria-selected': true,
      tabIndex: 0,
      'aria-controls': 'a b',
      'aria-label': 'Slides 1 to 2',
    })
  })

  it('reads the edges from the offset once measured, from the page before', () => {
    const layout = {
      clientSize: 200,
      scrollSize: 600,
      slides: [0, 200, 400].map((offset) => ({ offset, size: 200 })),
    }
    expect(getCarouselEdges(model(null, 2), { offset: 0, inView: null })).toEqual({
      atStart: false,
      atEnd: true,
    })
    expect(getCarouselEdges(model(layout, 2), { offset: 0, inView: null })).toEqual({
      atStart: true,
      atEnd: false,
    })
    expect(getCarouselEdges(model(layout, 0), { offset: 400, inView: null })).toEqual({
      atStart: false,
      atEnd: true,
    })
  })

  it('writes a pre-hydration script that scrolls to the initial child', () => {
    const viewport = document.createElement('div')
    const slides = [0, 1, 2].map(() => document.createElement('div'))
    viewport.append(...slides)
    document.body.append(viewport)
    Object.defineProperty(viewport, 'clientWidth', { value: 200 })
    Object.defineProperty(viewport, 'scrollWidth', { value: 600 })
    stubBox(viewport, () => ({ left: 0, width: 200 }))
    slides.forEach((slide, index) => stubBox(slide, () => ({ left: index * 200, width: 200 })))
    const scrollTo = vi.fn()
    viewport.scrollTo = scrollTo as unknown as typeof viewport.scrollTo
    const script = document.createElement('script')
    viewport.after(script)
    Object.defineProperty(document, 'currentScript', { configurable: true, value: script })
    // eslint-disable-next-line no-new-func
    new Function(
      getCarouselPrehydrationScript({ index: 2, orientation: 'horizontal', align: 'start' }),
    )()
    Reflect.deleteProperty(document, 'currentScript')
    expect(scrollTo).toHaveBeenCalledWith({ left: 400, behavior: 'instant' })
  })
})
