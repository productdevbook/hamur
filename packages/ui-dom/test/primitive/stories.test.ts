// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadStories() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/stories')
  return { ...k, kernel, ...module }
}

/** One frame of the fake clock, rounded up. */
const FRAME = 17

/** An IntersectionObserver the test calls by hand. */
class Intersections {
  static callbacks: ((entries: { isIntersecting: boolean }[]) => void)[] = []
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    Intersections.callbacks.push(callback)
  }
  observe() {}
  disconnect() {}
  static fire(isIntersecting: boolean) {
    for (const callback of Intersections.callbacks) callback([{ isIntersecting }])
  }
}

type FakeMedia = ReturnType<typeof fakeMedia>

/** What jsdom's media elements lack: a clock the test moves, and `play()` that can be refused. */
function fakeMedia(element: HTMLMediaElement, given: Record<string, unknown> = {}) {
  const values = {
    paused: true,
    currentTime: 0,
    duration: 10,
    readyState: 4,
    networkState: 1,
    ended: false,
    muted: false,
    error: null as unknown,
    ...given,
  }
  const reject: string[] = []
  const fire = (type: string) => element.dispatchEvent(new Event(type))
  const queue = (type: string) => queueMicrotask(() => fire(type))
  const play = vi.fn(() => {
    const name = reject.shift()
    if (name) return Promise.reject(Object.assign(new Error(name), { name }))
    values.paused = false
    queue('play')
    return Promise.resolve()
  })
  const pause = vi.fn(() => {
    if (values.paused) return
    values.paused = true
    queue('pause')
  })
  for (const key of Object.keys(values) as (keyof typeof values)[]) {
    Object.defineProperty(element, key, {
      configurable: true,
      get: () => values[key],
      set: (value: never) => {
        values[key] = value
      },
    })
  }
  Object.assign(element, { play, pause })
  return { element, values, play, pause, reject, fire }
}

describe('storiesPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadStories>>
  const unmounts: (() => void)[] = []
  let warnings: ReturnType<typeof vi.spyOn>

  beforeAll(async () => {
    s = await loadStories()
  })
  beforeEach(() => {
    vi.useFakeTimers()
    // A browser's own observer reports in its own time, which the fake clock does not move.
    vi.stubGlobal('IntersectionObserver', undefined)
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    document.documentElement.removeAttribute('dir')
    Intersections.callbacks = []
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  type ItemInit = string | { html?: string; duration?: number; media?: Record<string, unknown> }

  function render(
    options: Record<string, unknown> = {},
    contents: ItemInit[] = ['A', 'B', 'C'],
    { control = true } = {},
  ) {
    const instance = s.kernel.createInstance(s.storiesPrimitive, {
      host: s.testHost.host(),
      options: { count: contents.length, ...options } as never,
    })
    const removals = new Map<Element, () => void>()
    const part = (...args: Parameters<typeof mount>) => {
      const mounted = mount(...args)
      unmounts.push(mounted.unmount)
      removals.set(mounted.element, mounted.unmount)
      return mounted.element
    }
    const root = part(instance, 'root', { tag: 'div' })
    const inRoot = () => root
    const controlPart = control
      ? part(instance, 'autoplayControl', { tag: 'button', container: inRoot })
      : null
    const mute = part(instance, 'muteButton', { tag: 'button', container: inRoot })
    const progress = part(instance, 'progress', { tag: 'div', container: inRoot })
    const segments = contents.map((_, index) =>
      part(instance, 'progressSegment', {
        tag: 'div',
        props: { index },
        container: () => progress,
      }),
    )
    const viewport = part(instance, 'viewport', { tag: 'div', container: inRoot })
    const media: (FakeMedia | null)[] = []
    const items = contents.map((init, index) => {
      const { html = '', duration, media: given } = typeof init === 'string' ? { html: init } : init
      return part(instance, 'item', {
        tag: 'div',
        props: { index, duration },
        // The content is there before the Item is bound, as in a renderer.
        container: () =>
          ({
            append(element: HTMLElement) {
              element.innerHTML = html || (given ? '<video src="a.mp4"></video>' : '')
              media[index] = given ? fakeMedia(element.querySelector('video')!, given) : null
              viewport.append(element)
            },
          }) as unknown as Element,
      })
    })
    const previous = part(instance, 'previous', { tag: 'button', container: inRoot })
    const next = part(instance, 'next', { tag: 'button', container: inRoot })
    const progressOf = (index: number) =>
      segments[index].style.getPropertyValue('--stories-progress')
    return {
      instance,
      root,
      control: controlPart!,
      mute,
      progress,
      segments,
      viewport,
      items,
      media,
      previous,
      next,
      progressOf,
      unmountItem: (index: number) => removals.get(items[index])!(),
      unmountViewport: () => removals.get(viewport)!(),
      value: () => instance.state.value,
    }
  }

  const click = (element: Element, detail = 1) =>
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  const pointer = (target: EventTarget, type: string, init: PointerEventInit = {}) => {
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'touch',
      button: 0,
      ...init,
    })
    target.dispatchEvent(event)
    return event
  }
  const key = (target: Element, name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: name,
      ...init,
    })
    target.dispatchEvent(event)
    return event
  }
  /** What was put off until the browser has processed a change of the content. */
  const settleContent = async () => {
    await Promise.resolve()
    vi.advanceTimersByTime(1)
  }
  const setVisibility = (visibility: 'visible' | 'hidden') => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility)
    document.dispatchEvent(new Event('visibilitychange'))
  }
  const warned = (text: string) =>
    warnings.mock.calls.some(([message]: unknown[]) => String(message).includes(text))

  describe('parts', () => {
    it('renders the current item, its names and the segments from the options', () => {
      const t = render({ defaultValue: 1 })
      expect(t.root.getAttribute('role')).toBe('group')
      expect(t.root.getAttribute('aria-roledescription')).toBe('stories')
      expect(t.items.map((item) => item.getAttribute('aria-label'))).toEqual([
        'Story 1 of 3',
        'Story 2 of 3',
        'Story 3 of 3',
      ])
      expect(t.items.map((item) => item.hasAttribute('hidden'))).toEqual([true, false, true])
      expect(t.items.map((item) => item.hasAttribute('data-active'))).toEqual([false, true, false])
      expect(t.segments.map((each) => each.hasAttribute('data-complete'))).toEqual([
        true,
        false,
        false,
      ])
      expect(t.progress.getAttribute('aria-hidden')).toBe('true')
      expect(document.querySelector('[role="progressbar"]')).toBe(null)
      expect(t.previous.getAttribute('aria-label')).toBe('Previous story')
      expect(t.next.getAttribute('aria-label')).toBe('Next story')
    })

    it('shows the last item for a `value` past it', () => {
      const t = render({ value: 9 })
      expect(t.items[2].hasAttribute('hidden')).toBe(false)
    })

    it('takes the texts from `labels`', () => {
      const t = render({ labels: { pause: 'Duraklat', item: '{index}/{count}' } })
      expect(t.control.getAttribute('aria-label')).toBe('Duraklat')
      expect(t.items[1].getAttribute('aria-label')).toBe('2/3')
    })

    it('warns without an AutoplayControl, not with one', () => {
      render()
      vi.advanceTimersByTime(1)
      expect(warned('no AutoplayControl')).toBe(false)
      render({}, ['A'], { control: false })
      vi.advanceTimersByTime(1)
      expect(warned('no AutoplayControl')).toBe(true)
    })

    it('sets `actionsRef` while the Root is bound', () => {
      const actionsRef = { current: null as { next(): void; pause(): void } | null }
      const t = render({ actionsRef })
      actionsRef.current!.next()
      expect(t.value()).toBe(1)
      actionsRef.current!.pause()
      expect(t.instance.state.playing).toBe(false)
      for (const unmount of unmounts.splice(0)) unmount()
      expect(actionsRef.current).toBe(null)
    })
  })

  describe('the clock', () => {
    it('goes on after `duration`, not 1 ms before', () => {
      const onValueChange = vi.fn()
      const t = render({ duration: 1000, onValueChange })
      vi.advanceTimersByTime(999)
      expect(t.value()).toBe(0)
      vi.advanceTimersByTime(FRAME)
      expect(t.value()).toBe(1)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('autoplay')
      expect(t.instance.state.playing).toBe(true)
    })

    it("lets an item's own `duration` win", () => {
      const t = render({ duration: 1000 }, [{ html: 'A', duration: 300 }, 'B', 'C'])
      vi.advanceTimersByTime(300 + FRAME)
      expect(t.value()).toBe(1)
      vi.advanceTimersByTime(900)
      expect(t.value()).toBe(1)
      vi.advanceTimersByTime(100 + FRAME)
      expect(t.value()).toBe(2)
    })

    it('writes the progress on the current segment only', () => {
      const t = render({ duration: 1000 })
      expect(t.progressOf(0)).toBe('0')
      vi.advanceTimersByTime(500)
      expect(Number(t.progressOf(0))).toBeGreaterThan(0.45)
      expect(Number(t.progressOf(0))).toBeLessThanOrEqual(0.5)
      click(t.next)
      expect(t.progressOf(0)).toBe('')
      expect(t.progressOf(1)).toBe('0')
    })

    it('stays on the last item, full, and calls `onComplete` once', () => {
      const onComplete = vi.fn()
      const t = render({ duration: 1000, defaultValue: 2, onComplete })
      vi.advanceTimersByTime(1000 + FRAME)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].reason).toBe('autoplay')
      vi.advanceTimersByTime(5000)
      click(t.next)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(t.value()).toBe(2)
      expect(t.progressOf(2)).toBe('1')
      expect(t.root.hasAttribute('data-playing')).toBe(true)
    })

    it('starts the last item over when it is played again after its end', () => {
      const onComplete = vi.fn()
      const t = render({ duration: 1000, defaultValue: 2, onComplete })
      vi.advanceTimersByTime(1000 + FRAME)
      click(t.control)
      click(t.control)
      expect(t.progressOf(2)).toBe('0')
      vi.advanceTimersByTime(1000 + FRAME)
      expect(onComplete).toHaveBeenCalledTimes(2)
    })

    it('starts the last item over when a controlled `playing` goes back on after its end', () => {
      const options = { count: 3, duration: 1000, defaultValue: 2, playing: true }
      const t = render(options)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.progressOf(2)).toBe('1')
      t.instance.update({ ...options, playing: false } as never)
      t.instance.update(options as never)
      expect(t.progressOf(2)).toBe('0')
      vi.advanceTimersByTime(500)
      expect(Number(t.progressOf(2))).toBeGreaterThan(0.4)
    })

    it('starts the last item over from `play()` right after its end', () => {
      const actionsRef = { current: null as { play(): void } | null }
      const onComplete = vi.fn()
      const t = render({ duration: 1000, defaultValue: 2, actionsRef, onComplete })
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.progressOf(2)).toBe('1')
      actionsRef.current!.play()
      expect(t.progressOf(2)).toBe('0')
      vi.advanceTimersByTime(1000 + FRAME)
      expect(onComplete).toHaveBeenCalledTimes(2)
    })

    it('waits where a controlled `value` does not follow', () => {
      const onValueChange = vi.fn()
      const t = render({ value: 0, duration: 1000, onValueChange })
      vi.advanceTimersByTime(5000)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(t.progressOf(0)).toBe('1')
      t.instance.update({ count: 3, value: 1, duration: 1000, onValueChange } as never)
      expect(t.progressOf(1)).toBe('0')
      vi.advanceTimersByTime(1000 + FRAME)
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it('starts once the images have loaded or failed', () => {
      const t = render({ duration: 1000 }, ['', 'B'])
      const images = ['a.png', 'b.png'].map((source) => {
        const image = document.createElement('img')
        image.setAttribute('data-source', source)
        return image
      })
      const complete = [false, false]
      images.forEach((image, index) =>
        Object.defineProperty(image, 'complete', { get: () => complete[index] }),
      )
      t.items[0].append(...images)
      return Promise.resolve().then(() => {
        expect(t.root.hasAttribute('data-loading')).toBe(true)
        const before = t.progressOf(0)
        vi.advanceTimersByTime(3000)
        expect(t.value()).toBe(0)
        expect(t.progressOf(0)).toBe(before)
        complete[0] = true
        images[0].dispatchEvent(new Event('load'))
        expect(t.root.hasAttribute('data-loading')).toBe(true)
        complete[1] = true
        images[1].dispatchEvent(new Event('error'))
        expect(t.root.hasAttribute('data-loading')).toBe(false)
        vi.advanceTimersByTime(1000 + FRAME)
        expect(t.value()).toBe(1)
      })
    })

    it('waits for the new source of an image, and not for one whose source is gone', async () => {
      const t = render({ duration: 1000 }, ['<img>', 'B'])
      const image = t.items[0].querySelector('img')!
      let complete = true
      Object.defineProperty(image, 'complete', { get: () => complete })
      vi.advanceTimersByTime(600)
      complete = false
      image.setAttribute('src', 'b.png')
      await settleContent()
      expect(t.root.hasAttribute('data-loading')).toBe(true)
      vi.advanceTimersByTime(3000)
      expect(t.value()).toBe(0)
      complete = true
      image.removeAttribute('src')
      await settleContent()
      expect(t.root.hasAttribute('data-loading')).toBe(false)
      vi.advanceTimersByTime(400 + 2 * FRAME)
      expect(t.value()).toBe(1)
    })
  })

  describe('holds', () => {
    /** Half of the item, a long hold, then what is left of it. */
    const expectRemainder = (t: ReturnType<typeof render>, start: () => void, end: () => void) => {
      vi.advanceTimersByTime(600)
      start()
      expect(t.root.hasAttribute('data-paused')).toBe(true)
      expect(t.root.hasAttribute('data-playing')).toBe(true)
      vi.advanceTimersByTime(5000)
      expect(t.value()).toBe(0)
      end()
      expect(t.root.hasAttribute('data-paused')).toBe(false)
      vi.advanceTimersByTime(350)
      expect(t.value()).toBe(0)
      vi.advanceTimersByTime(50 + 2 * FRAME)
      expect(t.value()).toBe(1)
    }

    it('keeps the remainder while the page is hidden', () => {
      const t = render({ duration: 1000 })
      expectRemainder(
        t,
        () => setVisibility('hidden'),
        () => setVisibility('visible'),
      )
    })

    it('keeps the remainder while pressed', () => {
      const t = render({ duration: 1000 })
      expectRemainder(
        t,
        () => pointer(t.viewport, 'pointerdown'),
        () => pointer(t.viewport, 'pointerup'),
      )
    })

    it('waits until the Root is known to be on the screen, and while it is not', () => {
      vi.stubGlobal('IntersectionObserver', Intersections)
      const t = render({ duration: 1000 })
      vi.advanceTimersByTime(5000)
      expect(t.value()).toBe(0)
      expect(t.progressOf(0)).toBe('0')
      Intersections.fire(true)
      expectRemainder(
        t,
        () => Intersections.fire(false),
        () => Intersections.fire(true),
      )
    })

    it('keeps the remainder while focus is inside the Viewport', () => {
      const t = render({ duration: 1000 }, ['<a href="#more">More</a>', 'B'])
      const link = t.items[0].querySelector('a')!
      expectRemainder(
        t,
        () => {
          pointer(link, 'pointerdown', { pointerType: 'mouse' })
          link.focus()
          pointer(link, 'pointerup', { pointerType: 'mouse' })
          expect(document.activeElement).toBe(link)
        },
        () => link.blur(),
      )
    })

    it.each([
      { name: 'its Item', remove: (t: ReturnType<typeof render>) => t.unmountItem(0) },
      { name: 'the Viewport', remove: (t: ReturnType<typeof render>) => t.unmountViewport() },
    ])('lets go when $name is removed with the focus in it', async ({ remove }) => {
      const t = render({ duration: 1000 }, ['<a href="#more">More</a>', 'B'])
      const link = t.items[0].querySelector('a')!
      pointer(link, 'pointerdown', { pointerType: 'mouse' })
      link.focus()
      pointer(link, 'pointerup', { pointerType: 'mouse' })
      expect(t.instance.state.rotation.focusWithin).toBe(true)
      // A browser may send no `focusout` for a removed element.
      t.root.addEventListener('focusout', (event) => event.stopImmediatePropagation(), true)
      remove(t)
      expect(document.activeElement).toBe(document.body)
      await settleContent()
      expect(t.instance.state.rotation.focusWithin).toBe(false)
    })

    it('does not undo a pause of the AutoplayControl', () => {
      const t = render({ duration: 1000 })
      click(t.control)
      pointer(t.viewport, 'pointerdown')
      pointer(t.viewport, 'pointerup')
      setVisibility('hidden')
      setVisibility('visible')
      expect(t.root.hasAttribute('data-paused')).toBe(false)
      vi.advanceTimersByTime(5000)
      expect(t.value()).toBe(0)
      click(t.control)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.value()).toBe(1)
    })
  })

  describe('press and hold', () => {
    it.each([{ pointerType: 'mouse' }, { pointerType: 'touch' }, { pointerType: 'pen' }])(
      'goes on for a tap and pauses for a hold with $pointerType',
      ({ pointerType }) => {
        const t = render({ duration: 5000 })
        pointer(t.next, 'pointerdown', { pointerType })
        vi.advanceTimersByTime(499)
        expect(t.root.hasAttribute('data-held')).toBe(false)
        pointer(t.next, 'pointerup', { pointerType })
        click(t.next)
        expect(t.value()).toBe(1)

        pointer(t.next, 'pointerdown', { pointerType })
        vi.advanceTimersByTime(600)
        expect(t.root.hasAttribute('data-held')).toBe(true)
        pointer(t.next, 'pointerup', { pointerType })
        click(t.next)
        expect(t.root.hasAttribute('data-held')).toBe(false)
        expect(t.value()).toBe(1)

        pointer(t.next, 'pointerdown', { pointerType })
        pointer(t.next, 'pointerup', { pointerType })
        click(t.next)
        expect(t.value()).toBe(2)
      },
    )

    it('lets go when the pointer moves, so a swipe keeps working', () => {
      const t = render()
      pointer(t.viewport, 'pointerdown', { clientX: 50 })
      expect(t.root.hasAttribute('data-paused')).toBe(true)
      pointer(t.viewport, 'pointermove', { clientX: 58 })
      expect(t.root.hasAttribute('data-paused')).toBe(true)
      pointer(t.viewport, 'pointermove', { clientX: 62 })
      expect(t.root.hasAttribute('data-paused')).toBe(false)
      vi.advanceTimersByTime(600)
      expect(t.root.hasAttribute('data-held')).toBe(false)
    })

    it('opens no context menu and selects nothing during a touch', () => {
      const t = render()
      const fire = (type: string) => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true })
        t.viewport.dispatchEvent(event)
        return event.defaultPrevented
      }
      expect(fire('contextmenu')).toBe(false)
      pointer(t.viewport, 'pointerdown')
      expect(fire('selectstart')).toBe(true)
      expect(fire('contextmenu')).toBe(true)
    })

    it('leaves a press in a text field alone', () => {
      const t = render({}, ['<input>', 'B'])
      pointer(t.items[0].querySelector('input')!, 'pointerdown')
      expect(t.root.hasAttribute('data-paused')).toBe(false)
      pointer(t.items[0], 'pointerdown')
      expect(t.root.hasAttribute('data-paused')).toBe(true)
    })
  })

  describe('navigation', () => {
    it('goes back and on from the zones, and keeps playing', () => {
      const onValueChange = vi.fn()
      const t = render({ onValueChange })
      click(t.next)
      click(t.previous)
      expect(onValueChange.mock.calls.map(([value, details]) => [value, details.reason])).toEqual([
        [1, 'next-press'],
        [0, 'previous-press'],
      ])
      expect(t.instance.state.playing).toBe(true)
    })

    it('starts the first item over with `onStartReached`', () => {
      const onStartReached = vi.fn()
      const t = render({ duration: 1000, onStartReached })
      vi.advanceTimersByTime(800)
      click(t.previous)
      expect(onStartReached).toHaveBeenCalledTimes(1)
      expect(onStartReached.mock.calls[0][0].reason).toBe('previous-press')
      expect(t.progressOf(0)).toBe('0')
      vi.advanceTimersByTime(900)
      expect(t.value()).toBe(0)
    })

    it('completes with Next on the last item', () => {
      const onComplete = vi.fn()
      const t = render({ defaultValue: 2, onComplete })
      click(t.next)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].reason).toBe('next-press')
      expect(t.progressOf(2)).toBe('1')
    })

    it.each([
      { dir: 'ltr', on: 'ArrowRight', back: 'ArrowLeft' },
      { dir: 'rtl', on: 'ArrowLeft', back: 'ArrowRight' },
    ])('goes on with $on and back with $back in $dir', ({ dir, on, back }) => {
      const onValueChange = vi.fn()
      const t = render({ onValueChange })
      t.root.style.direction = dir
      expect(key(t.control, on).defaultPrevented).toBe(true)
      expect(t.value()).toBe(1)
      key(t.control, back)
      expect(t.value()).toBe(0)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('leaves the arrows to a text field, to a modifier and to the page', () => {
      const t = render({}, ['<input><p>text</p>', 'B'])
      key(t.items[0].querySelector('input')!, 'ArrowRight')
      key(t.control, 'ArrowRight', { altKey: true })
      key(document.body, 'ArrowRight')
      expect(t.value()).toBe(0)
      key(t.items[0].querySelector('p')!, 'ArrowRight')
      expect(t.value()).toBe(1)
    })

    it('keeps the focus of an item an arrow hides, on the Viewport', () => {
      const t = render({}, ['<a href="#more">More</a>', 'B'])
      const link = t.items[0].querySelector('a')!
      link.focus()
      key(link, 'ArrowRight')
      expect(t.value()).toBe(1)
      expect(document.activeElement).toBe(t.viewport)
      t.viewport.blur()
      expect(t.viewport.hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('starting and stopping', () => {
    it('stops for keyboard focus, until the control starts it', () => {
      const onPlayingChange = vi.fn()
      const t = render({ duration: 1000, onPlayingChange })
      t.control.focus()
      expect(onPlayingChange.mock.calls[0][0]).toBe(false)
      expect(onPlayingChange.mock.calls[0][1].reason).toBe('focus-in')
      expect(t.control.getAttribute('aria-label')).toBe('Play')
      click(t.control)
      expect(onPlayingChange.mock.calls[1][1].reason).toBe('autoplay-press')
      expect(t.control.getAttribute('aria-label')).toBe('Pause')
      t.next.focus()
      expect(onPlayingChange).toHaveBeenCalledTimes(2)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.value()).toBe(1)
    })

    it('does not stop for the focus of a press', () => {
      const t = render()
      pointer(t.next, 'pointerdown', { pointerType: 'mouse' })
      t.next.focus()
      expect(document.activeElement).toBe(t.next)
      expect(t.instance.state.playing).toBe(true)
    })

    it('starts stopped under reduced motion', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
      const onPlayingChange = vi.fn()
      const t = render({ duration: 1000, onPlayingChange })
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      expect(onPlayingChange.mock.calls[0][1].reason).toBe('initial')
      vi.advanceTimersByTime(3000)
      expect(t.value()).toBe(0)
      click(t.control)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.value()).toBe(1)
    })

    it.each([
      { name: 'does not follow', cancel: false, shown: 0 },
      { name: 'is kept by a canceled change', cancel: true, shown: 1 },
    ])('shows item $shown under reduced motion when a controlled `playing` $name', (each) => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
      const onPlayingChange = vi.fn((_: boolean, details: { cancel(): void }) => {
        if (each.cancel) details.cancel()
      })
      const t = render({ duration: 1000, playing: true, onPlayingChange })
      expect(onPlayingChange).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.value()).toBe(each.shown)
      if (each.cancel) return
      expect(t.control.getAttribute('aria-label')).toBe('Play')
      click(t.control)
      expect(onPlayingChange.mock.lastCall![0]).toBe(true)
      vi.advanceTimersByTime(1000 + FRAME)
      expect(t.value()).toBe(1)
    })

    it('keeps playing where a change is canceled', () => {
      const t = render({
        onPlayingChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
      })
      click(t.control)
      expect(t.instance.state.playing).toBe(true)
      expect(t.control.getAttribute('aria-label')).toBe('Pause')
    })

    it('announces an item only while the stories do not play', () => {
      const t = render({ duration: 1000 })
      expect(t.viewport.getAttribute('aria-live')).toBe('off')
      pointer(t.viewport, 'pointerdown')
      expect(t.viewport.getAttribute('aria-live')).toBe('off')
      pointer(t.viewport, 'pointerup')
      click(t.control)
      expect(t.viewport.getAttribute('aria-live')).toBe('polite')
      click(t.control)
      expect(t.viewport.getAttribute('aria-live')).toBe('off')
    })
  })

  describe('onItemSeen', () => {
    it('is called once per item', () => {
      const onItemSeen = vi.fn()
      const t = render({ onItemSeen })
      click(t.next)
      click(t.previous)
      click(t.next)
      expect(onItemSeen.mock.calls.map(([index]) => index)).toEqual([0, 1])
    })

    it('waits for a visible page and a Root on the screen', () => {
      vi.stubGlobal('IntersectionObserver', Intersections)
      setVisibility('hidden')
      const onItemSeen = vi.fn()
      render({ onItemSeen })
      Intersections.fire(false)
      setVisibility('visible')
      expect(onItemSeen).not.toHaveBeenCalled()
      Intersections.fire(true)
      expect(onItemSeen).toHaveBeenCalledTimes(1)
    })

    it('is called for a stopped item too, once its media has loaded', () => {
      const onItemSeen = vi.fn()
      const t = render({ onItemSeen, defaultPlaying: false }, [
        { media: { readyState: 1, networkState: 2 } },
      ])
      expect(t.root.hasAttribute('data-loading')).toBe(true)
      expect(onItemSeen).not.toHaveBeenCalled()
      t.media[0]!.values.readyState = 2
      t.media[0]!.fire('loadeddata')
      expect(onItemSeen).toHaveBeenCalledTimes(1)
      expect(t.root.hasAttribute('data-loading')).toBe(false)
    })
  })

  describe('media', () => {
    const settle = async () => {
      for (let i = 0; i < 6; i += 1) await Promise.resolve()
    }

    it('follows its media and goes on at its end, not after `duration`', () => {
      const t = render({ duration: 1000 }, [{ media: {} }, 'B'])
      const video = t.media[0]!
      expect(video.play).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(3000)
      expect(t.value()).toBe(0)
      expect(t.progressOf(0)).toBe('0')
      video.values.currentTime = 4
      vi.advanceTimersByTime(FRAME)
      expect(t.progressOf(0)).toBe('0.4')
      video.values.currentTime = 10
      video.values.ended = true
      video.values.paused = true
      video.fire('pause')
      video.fire('ended')
      expect(t.value()).toBe(1)
      expect(t.instance.state.playing).toBe(true)
    })

    it('is cut by the `duration` of its item', () => {
      const t = render({}, [{ media: {}, duration: 4000 }, 'B'])
      const video = t.media[0]!
      video.values.currentTime = 2
      vi.advanceTimersByTime(FRAME)
      expect(t.progressOf(0)).toBe('0.5')
      video.values.currentTime = 4
      vi.advanceTimersByTime(FRAME)
      expect(t.value()).toBe(1)
      expect(video.values.paused).toBe(true)
    })

    it('starts at 0, and pauses when its item is left', async () => {
      const t = render({}, [{ media: { currentTime: 7 } }, { media: { currentTime: 3 } }])
      const [first, second] = t.media as FakeMedia[]
      expect(first.values.currentTime).toBe(0)
      expect(second.play).not.toHaveBeenCalled()
      await settle()
      click(t.next)
      expect(first.values.paused).toBe(true)
      await settle()
      expect(second.values.currentTime).toBe(0)
      expect(second.values.paused).toBe(false)
      expect(t.instance.state.playing).toBe(true)
    })

    it('is paused by a hold and played after it', async () => {
      const t = render({}, [{ media: {} }, 'B'])
      const video = t.media[0]!
      pointer(t.viewport, 'pointerdown')
      expect(video.values.paused).toBe(true)
      await settle()
      pointer(t.viewport, 'pointerup')
      await settle()
      expect(video.values.paused).toBe(false)
      expect(t.instance.state.playing).toBe(true)
    })

    it('is loading while it waits for data', () => {
      const t = render({}, [{ media: {} }, 'B'])
      const video = t.media[0]!
      expect(t.root.hasAttribute('data-loading')).toBe(false)
      video.fire('waiting')
      expect(t.root.hasAttribute('data-loading')).toBe(true)
      expect(video.values.paused).toBe(false)
      video.fire('playing')
      expect(t.root.hasAttribute('data-loading')).toBe(false)
    })

    it.each([
      { name: 'an endless stream', given: { duration: Infinity }, plays: true },
      { name: 'media with an error', given: { error: { code: 4 } }, plays: false },
      { name: 'media with no usable source', given: { networkState: 3 }, plays: false },
    ])('shows $name for `duration`', ({ given, plays }) => {
      const t = render({ duration: 1000 }, [{ media: given }, 'B'])
      expect(t.media[0]!.play.mock.calls.length > 0).toBe(plays)
      vi.advanceTimersByTime(999)
      expect(t.value()).toBe(0)
      vi.advanceTimersByTime(FRAME)
      expect(t.value()).toBe(1)
    })

    it('goes on by time from where a source broke', () => {
      const t = render({ duration: 1000 }, [{ media: {} }, 'B'])
      const video = t.media[0]!
      video.values.currentTime = 5
      vi.advanceTimersByTime(FRAME)
      video.values.error = { code: 2 }
      video.fire('error')
      vi.advanceTimersByTime(400)
      expect(t.value()).toBe(0)
      vi.advanceTimersByTime(100 + 2 * FRAME)
      expect(t.value()).toBe(1)
    })

    /** Stopped at first, so the test can say how the browser answers `play()`. */
    const renderRefusing = (refusals: string[], options: Record<string, unknown> = {}) => {
      const t = render({ defaultPlaying: false, defaultMuted: false, ...options }, [
        { media: {} },
        'B',
      ])
      t.media[0]!.reject.push(...refusals)
      click(t.control)
      return { ...t, video: t.media[0]! }
    }

    it('mutes and tries again when the browser blocks sound', async () => {
      const onMutedChange = vi.fn()
      const t = renderRefusing(['NotAllowedError'], { onMutedChange })
      expect(t.video.values.muted).toBe(false)
      await settle()
      expect(onMutedChange).toHaveBeenCalledTimes(1)
      expect(onMutedChange.mock.calls[0][0]).toBe(true)
      expect(onMutedChange.mock.calls[0][1].reason).toBe('autoplay')
      expect(t.video.values.muted).toBe(true)
      expect(t.video.values.paused).toBe(false)
      expect(t.instance.state.playing).toBe(true)
    })

    it('plays muted before a controlled `muted` has followed', async () => {
      const options = { muted: false, defaultPlaying: false, defaultMuted: false }
      const t = renderRefusing(['NotAllowedError'], options)
      await settle()
      expect(t.video.play).toHaveBeenCalledTimes(2)
      expect(t.video.values.muted).toBe(true)
      expect(t.instance.state.playing).toBe(true)
      t.instance.update({ ...options, count: 2, muted: true } as never)
      expect(t.video.values.muted).toBe(true)
      expect(t.video.values.paused).toBe(false)
    })

    it('stops when the browser blocks muted media too', async () => {
      const onPlayingChange = vi.fn()
      const t = renderRefusing(['NotAllowedError', 'NotAllowedError'], { onPlayingChange })
      await settle()
      expect(t.video.play).toHaveBeenCalledTimes(2)
      expect(onPlayingChange.mock.lastCall![0]).toBe(false)
      expect(onPlayingChange.mock.lastCall![1].reason).toBe('autoplay')
      expect(t.control.getAttribute('aria-label')).toBe('Play')
    })

    it('stops where a controlled `playing` does not follow the block, until it is started', async () => {
      const options = { count: 2, playing: false, duration: 1000 }
      const t = render(options, [{ media: {} }, 'B'])
      const video = t.media[0]!
      video.reject.push('NotAllowedError')
      t.instance.update({ ...options, playing: true } as never)
      await settle()
      expect(t.control.getAttribute('aria-label')).toBe('Play')
      expect(t.root.hasAttribute('data-playing')).toBe(false)
      vi.advanceTimersByTime(3000)
      setVisibility('hidden')
      setVisibility('visible')
      expect(video.play).toHaveBeenCalledTimes(1)
      click(t.control)
      expect(video.play).toHaveBeenCalledTimes(2)
      expect(video.values.paused).toBe(false)
      expect(t.control.getAttribute('aria-label')).toBe('Pause')
    })

    it('names the MuteButton by the sound where a controlled `muted` does not follow', async () => {
      const onMutedChange = vi.fn()
      const t = renderRefusing(['NotAllowedError'], { muted: false, onMutedChange })
      expect(t.mute.getAttribute('aria-label')).toBe('Mute')
      await settle()
      expect(t.video.values.muted).toBe(true)
      expect(t.mute.getAttribute('aria-label')).toBe('Unmute')
      expect(t.root.hasAttribute('data-muted')).toBe(true)
      click(t.mute)
      expect(onMutedChange.mock.calls.map(([muted]) => muted)).toEqual([true, false])
      expect(t.video.values.muted).toBe(false)
      expect(t.mute.getAttribute('aria-label')).toBe('Mute')
    })

    it.each([
      { name: 'after its end', isOver: true },
      { name: 'while it plays', isOver: false },
    ])('starts over with a new source $name', async ({ isOver }) => {
      const t = render({ duration: 1000 }, [{ media: {} }])
      const { values, fire, play } = t.media[0]!
      await settle()
      values.currentTime = isOver ? 10 : 5
      if (isOver) {
        Object.assign(values, { ended: true, paused: true })
        fire('ended')
      } else {
        vi.advanceTimersByTime(FRAME)
      }
      expect(t.progressOf(0)).toBe(isOver ? '1' : '0.5')
      Object.assign(values, { ended: false, paused: true, currentTime: 0 })
      fire('emptied')
      expect(t.progressOf(0)).toBe('0')
      expect(play).toHaveBeenCalledTimes(2)
      values.error = { code: 4 }
      fire('error')
      vi.advanceTimersByTime(900)
      expect(Number(t.progressOf(0))).toBeLessThan(1)
    })

    it('pauses what else its item plays when it stops, not for a hold', () => {
      const t = render({}, [
        { html: '<video src="a.mp4"></video><audio src="b.mp3" tabindex="0"></audio>', media: {} },
        'B',
      ])
      const other = fakeMedia(t.items[0].querySelector('audio')!, { paused: false })
      pointer(other.element, 'pointerdown', { pointerType: 'mouse' })
      other.element.focus()
      pointer(other.element, 'pointerup', { pointerType: 'mouse' })
      expect(t.media[0]!.values.paused).toBe(true)
      expect(other.values.paused).toBe(false)
      other.element.blur()
      click(t.control)
      expect(t.instance.state.playing).toBe(false)
      expect(other.values.paused).toBe(true)
    })

    it('ignores a `play()` it interrupted itself', async () => {
      const t = renderRefusing(['AbortError'], { defaultMuted: true })
      pointer(t.viewport, 'pointerdown')
      await settle()
      expect(t.instance.state.playing).toBe(true)
      pointer(t.viewport, 'pointerup')
      expect(t.video.values.paused).toBe(false)
    })

    it('stops when something else pauses the media', () => {
      const t = render({}, [{ media: {} }, 'B'])
      t.media[0]!.values.paused = true
      t.media[0]!.fire('pause')
      expect(t.instance.state.playing).toBe(false)
      click(t.control)
      expect(t.media[0]!.values.paused).toBe(false)
    })

    it('pauses media that plays by itself in a hidden item or a stopped one', () => {
      const t = render({ defaultPlaying: false }, [{ media: {} }, { media: {} }])
      for (const video of t.media as FakeMedia[]) {
        video.values.paused = false
        video.fire('play')
        expect(video.values.paused).toBe(true)
      }
    })

    it('applies `muted` to every item from the MuteButton', () => {
      const onMutedChange = vi.fn()
      const t = render({ onMutedChange }, [{ media: {} }, { media: {} }])
      expect(t.media.map((video) => video!.values.muted)).toEqual([true, true])
      expect(t.mute.getAttribute('aria-label')).toBe('Unmute')
      click(t.mute)
      expect(onMutedChange.mock.calls[0][1].reason).toBe('trigger-press')
      expect(t.media.map((video) => video!.values.muted)).toEqual([false, false])
      expect(t.mute.getAttribute('aria-label')).toBe('Mute')
    })

    it('warns for `loop`', () => {
      const t = render({}, ['A', { media: { loop: true } }])
      expect(warned('`loop`')).toBe(false)
      click(t.next)
      expect(warned('`loop`')).toBe(true)
    })

    it('pauses it when the Root goes', () => {
      const t = render({}, [{ media: {} }])
      expect(t.media[0]!.values.paused).toBe(false)
      for (const unmount of unmounts.splice(0)) unmount()
      expect(t.media[0]!.values.paused).toBe(true)
    })
  })
})
