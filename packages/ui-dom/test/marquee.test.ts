// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import {
  MarqueeController,
  getMarqueeContentProps,
  getMarqueeRootProps,
  getMarqueeState,
  getMarqueeViewportProps,
} from '../src/marquee'
import type { MarqueeControllerParams } from '../src/marquee'
import { tabbable } from '../src/popups/tabbable'

/**
 * Marquee without a framework: a small adapter stores `playing`, draws the snapshot's copies and
 * calls `sync()` after each change. ResizeObserver, `getAnimations()` and `matchMedia` are
 * stubbed, as jsdom has none of them.
 */

const isJSDOM = /jsdom/.test(navigator.userAgent)

let resizeCallback: ResizeObserverCallback | null = null
let warnSpy: ReturnType<typeof vi.spyOn>

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback
  }

  observe() {}

  unobserve() {}

  disconnect() {}
}

interface FakeAnimation {
  animationName: string
  currentTime: number
}

const animations = new Map<Element, FakeAnimation>()

function stubAnimations(element: Element, currentTime = 0) {
  const animation = { animationName: 'base-ui-marquee', currentTime }
  animations.set(element, animation)
  ;(element as any).getAnimations = () => [animation]
  return animation
}

function stubMatchMedia(reduce: boolean) {
  const listeners = new Set<() => void>()
  const list = {
    matches: reduce,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => list)
  return {
    set(next: boolean) {
      list.matches = next
      listeners.forEach((listener) => listener())
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  resizeCallback = null
  animations.clear()
  resetWarnings()
})

function pointer(type: string, pointerType: string) {
  const event = new Event(type, { bubbles: type !== 'pointerenter' && type !== 'pointerleave' })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  return event
}

function animationEvent(type: string, target: Element) {
  const event = new Event(type, { bubbles: true })
  Object.defineProperty(event, 'animationName', { value: 'base-ui-marquee' })
  target.dispatchEvent(event)
}

function makeContent(index: number) {
  const element = document.createElement('ul')
  element.innerHTML = '<li><a href="/a">A</a></li><li><a href="/b">B</a></li>'
  if (index > 0) {
    element.setAttribute('data-copy', '')
  }
  return element
}

function setup(overrides: Partial<MarqueeControllerParams> = {}, options = { control: true }) {
  const root = document.createElement('div')
  const control = document.createElement('button')
  const viewport = document.createElement('div')
  viewport.style.columnGap = '24px'
  root.append(control, viewport)
  document.body.append(root)
  const contents: HTMLElement[] = []
  const setPlaying = vi.fn()
  const onLoopComplete = vi.fn()
  const onComplete = vi.fn()
  const params: MarqueeControllerParams = {
    playing: true,
    controlled: false,
    orientation: 'horizontal',
    reverse: false,
    speed: 50,
    loopCount: Infinity,
    overflowOnly: false,
    direction: 'ltr',
    setPlaying(playing, details) {
      if (details) {
        setPlaying(playing, details)
      }
      if (!details?.isCanceled && !params.controlled) {
        params.playing = playing
        render()
      }
    },
    onLoopComplete,
    onComplete,
    ...overrides,
  }
  const controller = new MarqueeController(() => params)

  function render() {
    const count = controller.getSnapshot().copies + 1
    while (contents.length < count) {
      const element = makeContent(contents.length)
      viewport.append(element)
      contents.push(element)
      controller.setContent(contents.length - 1, element)
    }
    while (contents.length > count) {
      contents.pop()!.remove()
      controller.setContent(contents.length, null)
    }
    controller.sync()
  }

  controller.subscribe(render)
  controller.setViewport(viewport)
  render()
  const unregister = options.control ? controller.registerPlayControl(control) : () => {}
  controller.mount(root)

  function resize(viewportSize: number, contentSize: number) {
    resizeCallback!(
      [
        {
          target: viewport,
          borderBoxSize: [{ inlineSize: viewportSize, blockSize: 40 }],
        } as unknown as ResizeObserverEntry,
        {
          target: contents[0],
          borderBoxSize: [{ inlineSize: contentSize, blockSize: 40 }],
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    )
  }

  return {
    root,
    control,
    viewport,
    contents,
    controller,
    params,
    setPlaying,
    onLoopComplete,
    onComplete,
    render,
    resize,
    unregister,
  }
}

describe('MarqueeController', () => {
  describe('measurement', () => {
    it('draws no copies and no motion before measurement', () => {
      const { controller, contents } = setup()
      const snapshot = controller.getSnapshot()
      expect(snapshot).toMatchObject({ measured: false, copies: 0, duration: 0 })
      expect(contents).toHaveLength(1)
      const props = getMarqueeContentProps(snapshot, {
        index: 0,
        playing: true,
        orientation: 'horizontal',
        reverse: false,
        loopCount: Infinity,
        overflowOnly: false,
      })
      expect(props.style.animationName).toBe('none')
      expect(props['aria-hidden']).toBe(undefined)
      expect(props['data-index']).toBe('0')
      expect(
        getMarqueeViewportProps(snapshot, { orientation: 'horizontal', direction: 'ltr' }).style,
      ).toMatchObject({ '--marquee-duration': '0s', overflowX: 'clip', display: 'flex' })
    })

    it('fills the Viewport with copies of the pitch, the gap read from CSS', () => {
      const { controller, contents, resize } = setup()
      resize(400, 312)
      expect(controller.getSnapshot()).toMatchObject({
        measured: true,
        copies: 2,
        gap: 24,
        overflowing: false,
      })
      expect(controller.getSnapshot().duration).toBeCloseTo(6.72)
      expect(contents).toHaveLength(3)
      resize(800, 312)
      expect(contents).toHaveLength(4)
      resize(200, 312)
      expect(controller.getSnapshot()).toMatchObject({ copies: 1, overflowing: true })
      expect(contents).toHaveLength(2)
    })

    it('marks copies hidden and moving once measured', () => {
      const { controller, resize } = setup()
      resize(400, 312)
      const props = getMarqueeContentProps(controller.getSnapshot(), {
        index: 1,
        playing: true,
        orientation: 'horizontal',
        reverse: true,
        loopCount: 2,
        overflowOnly: false,
      })
      expect(props['aria-hidden']).toBe('true')
      expect(props['data-copy']).toBe('')
      expect(props.style).toMatchObject({
        animationName: 'base-ui-marquee',
        animationIterationCount: '2',
        animationDirection: 'reverse',
        animationPlayState: 'running',
        animationFillMode: 'none',
        minInlineSize: 'max-content',
      })
    })

    it('draws no copies with overflowOnly while the content fits', () => {
      const { controller, resize, setPlaying } = setup({ overflowOnly: true })
      resize(400, 312)
      expect(controller.getSnapshot()).toMatchObject({ copies: 0, overflowing: false })
      expect(controller.isPlayControlDisabled()).toBe(true)
      controller.press(new Event('click'))
      expect(setPlaying).not.toHaveBeenCalled()
      resize(400, 500)
      expect(controller.getSnapshot()).toMatchObject({ copies: 1, overflowing: true })
      expect(controller.isPlayControlDisabled()).toBe(false)
    })
  })

  describe('playback', () => {
    it('toggles with the PlayControl, reason trigger-press', () => {
      const { controller, control, setPlaying, params } = setup()
      controller.press(new Event('click'), control)
      expect(setPlaying).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'trigger-press', trigger: control }),
      )
      expect(params.playing).toBe(false)
      controller.press(new Event('click'), control)
      expect(params.playing).toBe(true)
      expect(controller.getSnapshot().state.userStarted).toBe(true)
    })

    it('holds on mouse hover without changing playing, not on touch hover', () => {
      const { controller, root, setPlaying } = setup()
      root.dispatchEvent(pointer('pointerenter', 'touch'))
      expect(controller.getSnapshot().state.hovered).toBe(false)
      root.dispatchEvent(pointer('pointerenter', 'mouse'))
      const held = controller.getSnapshot()
      expect(held.state.hovered).toBe(true)
      expect(
        getMarqueeState(held, { playing: true, orientation: 'horizontal', reverse: false }),
      ).toMatchObject({ playing: true, paused: true })
      root.dispatchEvent(pointer('pointerleave', 'mouse'))
      expect(controller.getSnapshot().state.hovered).toBe(false)
      expect(setPlaying).not.toHaveBeenCalled()
    })

    it.each([{ name: 'pointerup' }, { name: 'pointercancel' }])(
      'holds on a touch press until $name',
      ({ name }) => {
        const { controller, root } = setup()
        root.dispatchEvent(pointer('pointerdown', 'touch'))
        expect(controller.getSnapshot().state.pressed).toBe(true)
        document.dispatchEvent(pointer(name, 'touch'))
        expect(controller.getSnapshot().state.pressed).toBe(false)
      },
    )

    // In a browser a dispatched `focusin` makes nothing `:focus-visible`.
    it.skipIf(!isJSDOM)('stops on keyboard focus, not on focus a pointer press brings', () => {
      const { root, control, setPlaying } = setup()
      root.dispatchEvent(pointer('pointerdown', 'mouse'))
      control.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      expect(setPlaying).not.toHaveBeenCalled()
      document.dispatchEvent(pointer('pointerup', 'mouse'))
      control.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      expect(setPlaying).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-in' }),
      )
    })

    it('keeps playing when the change is canceled', () => {
      const { controller, params } = setup({
        setPlaying: (_, details) => details?.cancel(),
      })
      controller.actions.pause()
      expect(params.playing).toBe(true)
      expect(controller.getSnapshot().state.playing).toBe(true)
    })

    it('stays as a controlled playing says', () => {
      const { controller, control, setPlaying, params } = setup({ controlled: true })
      controller.press(new Event('click'), control)
      controller.press(new Event('click'), control)
      expect(setPlaying).toHaveBeenNthCalledWith(1, false, expect.anything())
      expect(setPlaying).toHaveBeenNthCalledWith(2, false, expect.anything())
      expect(params.playing).toBe(true)
    })

    it('plays and pauses imperatively', () => {
      const { controller, setPlaying } = setup()
      controller.actions.pause()
      controller.actions.play()
      expect(setPlaying.mock.calls.map(([playing, details]) => [playing, details.reason])).toEqual([
        [false, 'imperative-action'],
        [true, 'imperative-action'],
      ])
    })
  })

  describe('reduced motion', () => {
    it('starts an uncontrolled Root paused at mount without reporting it', () => {
      stubMatchMedia(true)
      const { controller, setPlaying, params } = setup()
      expect(setPlaying).not.toHaveBeenCalled()
      expect(params.playing).toBe(false)
      expect(controller.getSnapshot().reducedMotion).toBe(true)
    })

    it('stops a controlled Root at mount with reason initial, once across a remount', () => {
      stubMatchMedia(true)
      const { controller, setPlaying, root } = setup({ controlled: true })
      controller.dispose()
      controller.mount(root)
      expect(setPlaying).toHaveBeenCalledTimes(1)
      expect(setPlaying).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'initial' }))
    })

    it('stops when turned on, starts nothing when turned off', () => {
      const media = stubMatchMedia(false)
      const { controller, setPlaying, params } = setup()
      media.set(true)
      expect(setPlaying).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'reduced-motion' }),
      )
      media.set(false)
      expect(params.playing).toBe(false)
      expect(controller.getSnapshot().reducedMotion).toBe(false)
      expect(setPlaying).toHaveBeenCalledTimes(1)
    })
  })

  describe('copies', () => {
    it('takes the copies out of the tab order and restores a moved element', async () => {
      const { contents, resize, viewport } = setup()
      resize(400, 312)
      const copyLink = contents[1].querySelector('a')!
      expect(copyLink.getAttribute('tabindex')).toBe('-1')
      expect(contents[0].querySelector('a')!.hasAttribute('tabindex')).toBe(false)
      const added = document.createElement('a')
      added.href = '/c'
      added.setAttribute('tabindex', '0')
      contents[2].append(added)
      await Promise.resolve()
      expect(added.getAttribute('tabindex')).toBe('-1')
      viewport.after(added)
      await Promise.resolve()
      expect(added.getAttribute('tabindex')).toBe('0')
    })

    it('takes the copies out of the tab order when mounted inside an inert container', async () => {
      const { contents, resize, root } = setup()
      const host = document.createElement('div')
      host.setAttribute('inert', '')
      root.before(host)
      host.append(root)
      contents[0].querySelector('a')!.setAttribute('tabindex', '0')
      resize(400, 312)
      await Promise.resolve()
      expect(contents).toHaveLength(3)
      host.removeAttribute('inert')
      await Promise.resolve()
      expect(contents.slice(1).map((copy) => tabbable(copy).length)).toEqual([0, 0])
      expect(tabbable(contents[0])).toHaveLength(2)
      expect(contents[0].querySelector('a')!.getAttribute('tabindex')).toBe('0')
    })

    it('aligns a new copy to the original', () => {
      const { contents, resize, render, controller } = setup()
      resize(400, 312)
      stubAnimations(contents[0], 1200)
      stubAnimations(contents[1])
      stubAnimations(contents[2])
      render()
      resize(800, 312)
      const added = contents[3]
      const animation = stubAnimations(added)
      controller.sync()
      expect(animation.currentTime).toBe(1200)
    })

    it('keeps the position across a speed change and a flip of reverse', () => {
      const { contents, resize, render, params } = setup()
      resize(400, 312)
      const all = contents.map((element) => stubAnimations(element, 1000))
      render()
      params.speed = 100
      render()
      expect(all.map((animation) => animation.currentTime)).toEqual([500, 500, 500])
      params.reverse = true
      render()
      expect(all[0].currentTime).toBeCloseTo(3360 - 500)
      expect(all[2].currentTime).toBe(all[0].currentTime)
    })

    it('restarts at 0 on a direction change', () => {
      const { contents, resize, render, params } = setup()
      resize(400, 312)
      const all = contents.map((element) => stubAnimations(element, 1000))
      render()
      params.direction = 'rtl'
      render()
      expect(all.map((animation) => animation.currentTime)).toEqual([0, 0, 0])
    })
  })

  describe('loops', () => {
    it('counts passes from the original and completes a finite run', () => {
      const { contents, resize, onLoopComplete, onComplete, setPlaying, controller, params } =
        setup({ loopCount: 2 })
      resize(400, 312)
      animationEvent('animationiteration', contents[1])
      expect(onLoopComplete).not.toHaveBeenCalled()
      animationEvent('animationiteration', contents[0])
      expect(onLoopComplete).toHaveBeenLastCalledWith(1)
      animationEvent('animationend', contents[0])
      expect(onLoopComplete).toHaveBeenLastCalledWith(2)
      expect(setPlaying).toHaveBeenLastCalledWith(
        false,
        expect.objectContaining({ reason: 'complete' }),
      )
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(params.playing).toBe(false)
      expect(controller.getSnapshot().state.completed).toBe(true)
    })

    it('restarts at 0 when pressed after completion', () => {
      const { contents, resize, controller, render } = setup({ loopCount: 1 })
      resize(400, 312)
      const all = contents.map((element) => stubAnimations(element, 6720))
      render()
      animationEvent('animationend', contents[0])
      controller.press(new Event('click'))
      expect(controller.getSnapshot().state.completed).toBe(false)
      expect(all.map((animation) => animation.currentTime)).toEqual([0, 0, 0])
    })

    it('restart() seeks every Content to 0', () => {
      const { contents, resize, controller, render } = setup()
      resize(400, 312)
      const all = contents.map((element) => stubAnimations(element, 2500))
      render()
      controller.actions.restart()
      expect(all.map((animation) => animation.currentTime)).toEqual([0, 0, 0])
    })
  })

  describe('warnings', () => {
    it('warns once after a tick without a PlayControl', () => {
      setup({}, { control: false })
      expect(warnSpy).not.toHaveBeenCalled()
      vi.advanceTimersByTime(0)
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(String(warnSpy.mock.calls[0][0])).toContain('Marquee.PlayControl')
    })

    it.each([
      { name: 'controlled', overrides: { controlled: true } },
      { name: 'a finite run under five seconds', overrides: { loopCount: 1, speed: 1000 } },
    ])('does not warn without a PlayControl when $name', ({ overrides }) => {
      const { resize } = setup(overrides, { control: false })
      resize(400, 312)
      vi.advanceTimersByTime(0)
      expect(warnSpy).not.toHaveBeenCalled()
    })

    it('warns when the PlayControl follows the Viewport', () => {
      const { root, control } = setup()
      root.append(control)
      vi.advanceTimersByTime(0)
      expect(String(warnSpy.mock.calls[0][0])).toContain('follows the Viewport')
    })

    it.each([
      { name: 'an invalid speed', overrides: { speed: 0 }, text: '`speed`' },
      { name: 'an invalid loopCount', overrides: { loopCount: -1 }, text: '`loopCount`' },
    ])('warns once for $name', ({ overrides, text }) => {
      const { render } = setup(overrides)
      render()
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(String(warnSpy.mock.calls[0][0])).toContain(text)
    })

    it('warns for an id inside the content and for the copy cap', () => {
      const { contents, resize, render, viewport } = setup()
      viewport.style.columnGap = '0px'
      contents[0].querySelector('li')!.id = 'item'
      render()
      expect(String(warnSpy.mock.calls[0][0])).toContain('`id`')
      resize(400, 2)
      expect(String(warnSpy.mock.calls[1][0])).toContain('50 copies')
    })
  })

  describe('dispose', () => {
    it('fires nothing after dispose and stays usable', () => {
      const { controller, contents, root, onLoopComplete, resize } = setup({}, { control: false })
      resize(400, 312)
      controller.dispose()
      vi.advanceTimersByTime(0)
      animationEvent('animationiteration', contents[0])
      expect(onLoopComplete).not.toHaveBeenCalled()
      expect(warnSpy).not.toHaveBeenCalled()
      controller.mount(root)
      vi.advanceTimersByTime(0)
      expect(warnSpy).toHaveBeenCalledTimes(1)
    })
  })

  it('renders the Root as a silent marquee', () => {
    expect(getMarqueeRootProps()).toEqual({ role: 'marquee', 'aria-live': 'off' })
  })
})
