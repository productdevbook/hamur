// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderZoomableView } from '../zoomable-view-fixture'

const WIDTH = 400
const HEIGHT = 300

class Resizes {
  static callbacks: (() => void)[] = []
  constructor(callback: () => void) {
    Resizes.callbacks.push(callback)
  }
  observe() {}
  disconnect() {}
  static fire() {
    for (const callback of Resizes.callbacks) callback()
  }
}

/** Sizes for an element jsdom does not lay out. */
const lay = (element: Element, sizes: Record<string, number>) => {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { configurable: true, value })
  }
}

const pointer = (
  target: EventTarget,
  type: string,
  x: number,
  y: number,
  init: Record<string, unknown> = {},
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: x,
    clientY: y,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
  })
  for (const [name, value] of Object.entries({
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: (init.pointerId ?? 1) === 1,
    ...init,
  })) {
    Object.defineProperty(event, name, { configurable: true, value })
  }
  return target.dispatchEvent(event)
}
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
/** Whether the wheel event was left to the page. */
const wheel = (target: Element, init: WheelEventInit) => {
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    clientX: WIDTH / 2,
    clientY: HEIGHT / 2,
    ...init,
  })
  // jsdom drops the modifiers of a WheelEvent.
  for (const name of ['ctrlKey', 'metaKey', 'shiftKey'] as const) {
    Object.defineProperty(event, name, { value: init[name] ?? false })
  }
  return target.dispatchEvent(event)
}
const click = (target: Element) =>
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
const text = (element: Element) => element.textContent!.replace('\u2060', '')
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('zoomableViewPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/zoomable-view')
  let bindPart: typeof import('../../src/primitive').bindPart
  const cleanups: (() => void)[] = []

  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/zoomable-view')
    bindPart = (await import('../../src/primitive')).bindPart
  })
  beforeEach(() => {
    Resizes.callbacks = []
    for (const each of new Set([window, document.defaultView!])) {
      Object.defineProperty(each, 'ResizeObserver', { configurable: true, value: Resizes })
    }
  })
  afterEach(() => {
    vi.useRealTimers()
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Omit<NonNullable<Parameters<typeof renderZoomableView>[3]>, 'options'> & {
      layout?: boolean
    } = {},
  ) => {
    const { layout = true, content = document.createElement('div'), ...rest } = given
    const view = renderZoomableView(k, module.zoomableViewPrimitive, bindPart, {
      options,
      content,
      ...rest,
    })
    cleanups.push(view.unmount)
    if (layout) {
      lay(view.viewport, { clientWidth: WIDTH, clientHeight: HEIGHT })
      lay(content, { offsetWidth: WIDTH, offsetHeight: HEIGHT })
      Resizes.fire()
    }
    return view
  }
  const disabledPans = (view: ReturnType<typeof render>) =>
    Object.entries(view.pan)
      .filter(([, button]) => button.getAttribute('aria-disabled') === 'true')
      .map(([direction]) => direction)

  describe('roles and names', () => {
    it('makes the Viewport a named, described tab stop and points the buttons at it', () => {
      const { viewport, zoomIn, pan } = render()
      expect(viewport.getAttribute('role')).toBe('group')
      expect(viewport.getAttribute('tabindex')).toBe('0')
      expect(viewport.getAttribute('aria-label')).toBe('Picture')
      expect(viewport.getAttribute('aria-roledescription')).toBe('zoomable view')
      expect(viewport.getAttribute('aria-describedby')).toBe('instructions')
      expect(viewport.getAttribute('aria-keyshortcuts')).toBe('+ - 0')
      expect(zoomIn.getAttribute('aria-controls')).toBe('viewport')
      expect(zoomIn.getAttribute('aria-label')).toBe('Zoom in')
      expect(pan.left.getAttribute('aria-label')).toBe('Pan left')
    })

    it('takes no label of its own beside aria-labelledby, and no description without a text', () => {
      const { viewport } = render(
        { labels: { instructions: '' } },
        { viewportProps: { 'aria-labelledby': 'title' } },
      )
      expect(viewport.getAttribute('aria-labelledby')).toBe('title')
      expect(viewport.hasAttribute('aria-label')).toBe(false)
      expect(viewport.hasAttribute('aria-describedby')).toBe(false)
    })

    it('writes the texts of Value and the instructions from the labels', () => {
      const { instance } = render({ defaultZoom: 2, labels: { value: '%{percent}' } })
      expect(module.getZoomableViewValueText(instance.state, instance.options)).toBe('%200')
      expect(module.getZoomableViewInstructionsText(instance.state, instance.options)).toContain(
        'arrow keys',
      )
    })
  })

  describe('server rendering', () => {
    const attrs = (slot: 'root' | 'viewport' | 'content' | 'pan', options: object) =>
      k.kernel
        .createInstance(module.zoomableViewPrimitive, { host: k.testHost.host('server'), options })
        .part(slot)
        .evaluate({ direction: 'up' }).attrs

    it('renders the fitted content and takes no touch', () => {
      expect(attrs('root', {})['data-zoomed']).toBe(undefined)
      expect(attrs('content', {}).style).toContain('--zoomable-view-zoom: 1;')
      expect(attrs('viewport', {}).style).toBe(undefined)
      expect(attrs('pan', {})['aria-disabled']).toBe('true')
    })

    it('renders a defaultZoom', () => {
      expect(attrs('root', { defaultZoom: 2 })['data-zoomed']).toBe('')
      expect(attrs('content', { defaultZoom: 2 }).style).toContain('--zoomable-view-zoom: 2;')
      expect(attrs('pan', { defaultZoom: 2 })['aria-disabled']).toBe('false')
    })
  })

  describe('buttons', () => {
    it('zoom by a step, say the zoom and end at the limits', () => {
      const onZoomChange = vi.fn()
      const view = render({ maxZoom: 2, onZoomChange })
      expect(view.zoomOut.getAttribute('aria-disabled')).toBe('true')
      expect(view.zoomOut.hasAttribute('disabled')).toBe(false)
      click(view.zoomIn)
      expect(view.zoom()).toBe(1.5)
      expect(text(view.status)).toBe('150%')
      expect(view.root.hasAttribute('data-zoomed')).toBe(true)
      click(view.zoomIn)
      expect(view.zoomIn.getAttribute('aria-disabled')).toBe('true')
      click(view.zoomIn)
      expect(onZoomChange).toHaveBeenCalledTimes(2)
      expect(onZoomChange.mock.calls[1][0]).toBe(2)
      expect(onZoomChange.mock.calls[1][1].reason).toBe('trigger-press')
      click(view.reset)
      expect(view.zoom()).toBe(1)
      expect(text(view.status)).toBe('100%')
      expect(view.reset.getAttribute('aria-disabled')).toBe('true')
    })

    it('pan to the edges, each disabled at its own', () => {
      const onPanChange = vi.fn()
      const view = render({ defaultZoom: 2, onPanChange })
      expect(disabledPans(view)).toEqual([])
      click(view.pan.left)
      expect(view.offset()).toEqual({ x: 100, y: 0 })
      expect(onPanChange.mock.lastCall![0]).toEqual({ x: 100, y: 0 })
      expect(onPanChange.mock.lastCall![1].reason).toBe('trigger-press')
      click(view.pan.left)
      click(view.pan.left)
      expect(view.offset()).toEqual({ x: 200, y: 0 })
      expect(onPanChange).toHaveBeenCalledTimes(2)
      expect(disabledPans(view)).toEqual(['left'])
      click(view.pan.down)
      expect(view.offset()).toEqual({ x: 200, y: -75 })
    })

    it('do not pan a fitted content', () => {
      expect(disabledPans(render())).toEqual(['up', 'down', 'left', 'right'])
    })
  })

  describe('keys', () => {
    it('zoom and fit', () => {
      const view = render()
      expect(key(view.viewport, '+')).toBe(false)
      key(view.viewport, '=')
      expect(view.zoom()).toBe(2)
      key(view.viewport, '-')
      expect(view.zoom()).toBe(1.5)
      expect(text(view.status)).toBe('150%')
      key(view.viewport, '0')
      expect(view.zoom()).toBe(1)
    })

    it('leave the arrows to the page at fit and pan while zoomed', () => {
      const view = render()
      expect(key(view.viewport, 'ArrowRight')).toBe(true)
      key(view.viewport, '+')
      key(view.viewport, '+')
      expect(key(view.viewport, 'ArrowRight')).toBe(false)
      expect(view.offset()).toEqual({ x: -40, y: 0 })
      key(view.viewport, 'ArrowUp')
      expect(view.offset()).toEqual({ x: -40, y: 30 })
      key(view.viewport, 'Home')
      expect(view.offset()).toEqual({ x: 200, y: 30 })
      key(view.viewport, 'End')
      expect(view.offset()).toEqual({ x: -200, y: 30 })
      expect(text(view.status)).toBe('200%')
    })

    it('leave modified keys and the keys of a field inside alone', () => {
      const field = document.createElement('input')
      const content = document.createElement('div')
      content.append(field)
      const view = render({}, { content })
      expect(key(view.viewport, '+', { ctrlKey: true })).toBe(true)
      expect(key(field, '+')).toBe(true)
      expect(view.zoom()).toBe(1)
      expect(key(view.viewport, '+')).toBe(false)
    })

    it('Escape fits first, and only then reaches what is around', () => {
      const outside = vi.fn()
      document.body.addEventListener('keydown', outside)
      cleanups.push(() => document.body.removeEventListener('keydown', outside))
      const view = render({ defaultZoom: 2 })
      expect(key(view.viewport, 'Escape')).toBe(false)
      expect(view.zoom()).toBe(1)
      expect(outside).not.toHaveBeenCalled()
      expect(key(view.viewport, 'Escape')).toBe(true)
      expect(outside).toHaveBeenCalledTimes(1)
    })

    it('Escape with a modifier is left to the browser', () => {
      const view = render({ defaultZoom: 2 })
      for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
        expect(key(view.viewport, 'Escape', { [modifier]: true }), modifier).toBe(true)
      }
      expect(view.zoom()).toBe(2)
      expect(key(view.viewport, 'Escape')).toBe(false)
    })

    it('Escape is kept once while the app does not fit, and again after a zoom', () => {
      const onZoomChange = vi.fn()
      const view = render({ zoom: 2, onZoomChange })
      expect(key(view.viewport, 'Escape')).toBe(false)
      expect(key(view.viewport, 'Escape')).toBe(true)
      expect(key(view.viewport, 'Escape')).toBe(true)
      expect(onZoomChange).toHaveBeenCalledTimes(3)
      view.update({ zoom: 3 })
      expect(key(view.viewport, 'Escape')).toBe(false)
    })

    it('Escape is left to a composition and to whoever handled it', () => {
      const view = render({ defaultZoom: 2 })
      key(view.viewport, 'Escape', { isComposing: true })
      expect(view.zoom()).toBe(2)
      const handle = (event: Event) => event.preventDefault()
      view.root.addEventListener('keydown', handle, true)
      key(view.viewport, 'Escape')
      expect(view.zoom()).toBe(2)
      view.root.removeEventListener('keydown', handle, true)
      key(view.viewport, 'Escape')
      expect(view.zoom()).toBe(1)
    })
  })

  describe('the wheel', () => {
    it('zooms about the pointer with Ctrl, silently, and is kept from the page at a limit', () => {
      const onZoomChange = vi.fn()
      const view = render({ maxZoom: 2, onZoomChange })
      expect(wheel(view.viewport, { deltaY: -100, ctrlKey: true, clientX: 300 })).toBe(false)
      expect(view.zoom()).toBeCloseTo(1.5)
      expect(view.offset().x).toBeCloseTo(-50)
      expect(onZoomChange.mock.lastCall![1].reason).toBe('wheel')
      wheel(view.viewport, { deltaY: -1000, ctrlKey: true })
      expect(view.zoom()).toBe(2)
      expect(wheel(view.viewport, { deltaY: -100, ctrlKey: true })).toBe(false)
      expect(wheel(view.viewport, { deltaY: -100, metaKey: true })).toBe(false)
      expect(text(view.status)).toBe('')
    })

    it('scrolls the page at fit', () => {
      const view = render()
      expect(wheel(view.viewport, { deltaY: 100 })).toBe(true)
      expect(view.zoom()).toBe(1)
    })

    it('pans while zoomed and gives the page the next turn at an edge', () => {
      vi.useFakeTimers()
      const view = render({ defaultZoom: 2 })
      expect(wheel(view.viewport, { deltaY: 100, deltaX: 20 })).toBe(false)
      expect(view.offset()).toEqual({ x: -20, y: -100 })
      expect(wheel(view.viewport, { deltaY: 100 })).toBe(false)
      expect(view.offset().y).toBe(-150)
      expect(wheel(view.viewport, { deltaY: 100 })).toBe(false)
      vi.advanceTimersByTime(250)
      expect(wheel(view.viewport, { deltaY: 100 })).toBe(true)
      expect(wheel(view.viewport, { deltaY: -100 })).toBe(true)
      vi.advanceTimersByTime(250)
      expect(wheel(view.viewport, { deltaY: -100 })).toBe(false)
      expect(view.offset().y).toBe(-50)
    })

    it('leaves a turn to whoever handled it', () => {
      const view = render({ defaultZoom: 2 })
      const handle = (event: Event) => event.preventDefault()
      view.content.addEventListener('wheel', handle)
      wheel(view.content, { deltaY: 100 })
      wheel(view.content, { deltaY: -100, ctrlKey: true })
      expect(view.zoom()).toBe(2)
      expect(view.offset().y).toBe(0)
      view.content.removeEventListener('wheel', handle)
      wheel(view.content, { deltaY: 100 })
      expect(view.offset().y).toBe(-100)
    })

    it('leaves a turn to a scroller inside, and zooms over it with Ctrl', () => {
      vi.useFakeTimers()
      const field = document.createElement('textarea')
      field.style.overflowY = 'auto'
      lay(field, { clientHeight: 50, scrollHeight: 200 })
      const content = document.createElement('div')
      content.append(field)
      const view = render({ defaultZoom: 2 }, { content })
      expect(wheel(field, { deltaY: 100 })).toBe(true)
      expect(view.offset().y).toBe(0)
      vi.advanceTimersByTime(250)
      expect(wheel(content, { deltaY: 100 })).toBe(false)
      expect(wheel(field, { deltaY: 20 })).toBe(false)
      expect(view.offset().y).toBe(-120)
      vi.advanceTimersByTime(250)
      expect(wheel(field, { deltaX: 100 })).toBe(false)
      expect(view.offset().x).toBe(-100)
      expect(wheel(field, { deltaY: -100, ctrlKey: true })).toBe(false)
      expect(view.zoom()).toBe(3)
    })

    it('zooms without a key with "always", and releases the page at a limit', () => {
      vi.useFakeTimers()
      const view = render({ wheelZoom: 'always' })
      expect(wheel(view.viewport, { deltaY: 100 })).toBe(true)
      vi.advanceTimersByTime(250)
      expect(wheel(view.viewport, { deltaY: -100 })).toBe(false)
      expect(view.zoom()).toBeCloseTo(1.5)
    })

    it('leaves the zoom to the browser with "never"', () => {
      const view = render({ wheelZoom: 'never', defaultZoom: 2 })
      expect(wheel(view.viewport, { deltaY: -100, ctrlKey: true })).toBe(true)
      expect(view.zoom()).toBe(2)
      expect(wheel(view.viewport, { deltaY: 10 })).toBe(false)
    })
  })

  describe('pointers', () => {
    it('one finger moves nothing at fit', () => {
      const view = render()
      pointer(view.viewport, 'pointerdown', 200, 150)
      pointer(view.viewport, 'pointermove', 100, 150)
      expect(view.root.hasAttribute('data-panning')).toBe(false)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
    })

    it('a drag pans past the slop, inside the edges, and holds the click after it', async () => {
      const onPanChange = vi.fn()
      const clicked = vi.fn()
      const view = render({ defaultZoom: 2, onPanChange })
      view.content.addEventListener('click', clicked)
      pointer(view.content, 'pointerdown', 200, 150, { pointerType: 'mouse' })
      pointer(document, 'pointermove', 205, 150, { pointerType: 'mouse' })
      expect(view.offset().x).toBe(0)
      pointer(document, 'pointermove', 260, 130, { pointerType: 'mouse' })
      expect(view.offset()).toEqual({ x: 60, y: -20 })
      expect(view.viewport.hasAttribute('data-panning')).toBe(true)
      expect(onPanChange.mock.lastCall![1].reason).toBe('drag')
      pointer(document, 'pointermove', 900, 130, { pointerType: 'mouse' })
      expect(view.offset().x).toBe(200)
      pointer(document, 'pointerup', 900, 130, { pointerType: 'mouse' })
      expect(view.viewport.hasAttribute('data-panning')).toBe(false)
      click(view.content)
      expect(clicked).not.toHaveBeenCalled()
      await tick()
      click(view.content)
      expect(clicked).toHaveBeenCalledTimes(1)
    })

    it('leaves a press on a control inside alone', () => {
      const content = document.createElement('div')
      const button = document.createElement('button')
      content.append(button)
      const view = render({ defaultZoom: 2 }, { content })
      pointer(button, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 260, 150)
      expect(view.offset().x).toBe(0)
      pointer(document, 'pointerup', 260, 150)
      pointer(content, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 260, 150)
      expect(view.offset().x).toBe(60)
    })

    it('two fingers zoom about their midpoint and follow it', () => {
      const onZoomChange = vi.fn()
      const view = render({ onZoomChange })
      pointer(view.viewport, 'pointerdown', 150, 150)
      pointer(view.viewport, 'pointerdown', 250, 150, { pointerId: 2 })
      expect(view.root.hasAttribute('data-pinching')).toBe(true)
      pointer(document, 'pointermove', 120, 150)
      pointer(document, 'pointermove', 320, 150, { pointerId: 2 })
      expect(view.zoom()).toBe(2)
      expect(view.offset()).toEqual({ x: 20, y: 0 })
      expect(onZoomChange.mock.lastCall![1].reason).toBe('pinch')
      expect(text(view.status)).toBe('')
      pointer(document, 'pointerup', 320, 150, { pointerId: 2 })
      expect(view.root.hasAttribute('data-pinching')).toBe(false)
      pointer(document, 'pointermove', 170, 150)
      expect(view.offset()).toEqual({ x: 70, y: 0 })
      pointer(document, 'pointerup', 170, 150)
      expect(view.root.hasAttribute('data-panning')).toBe(false)
    })

    it('a second finger turns a pan into a pinch', () => {
      const view = render({ defaultZoom: 2 })
      pointer(view.viewport, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 220, 150)
      expect(view.root.hasAttribute('data-panning')).toBe(true)
      pointer(view.viewport, 'pointerdown', 320, 150, { pointerId: 2 })
      expect(view.root.hasAttribute('data-panning')).toBe(false)
      pointer(document, 'pointermove', 370, 150, { pointerId: 2 })
      expect(view.zoom()).toBe(3)
    })

    it('a pinch leaves the zoom without pinchZoom', () => {
      const view = render({ pinchZoom: false })
      pointer(view.viewport, 'pointerdown', 150, 150)
      pointer(view.viewport, 'pointerdown', 250, 150, { pointerId: 2 })
      pointer(document, 'pointermove', 350, 150, { pointerId: 2 })
      expect(view.zoom()).toBe(1)
    })

    it('a canceled pointer ends the gesture, and the next one starts clean', () => {
      const view = render({ defaultZoom: 2 })
      pointer(view.viewport, 'pointerdown', 150, 150)
      pointer(view.viewport, 'pointerdown', 250, 150, { pointerId: 2 })
      pointer(document, 'pointercancel', 150, 150)
      expect(view.root.hasAttribute('data-pinching')).toBe(false)
      pointer(document, 'pointermove', 390, 150, { pointerId: 2 })
      expect(view.zoom()).toBe(2)
      pointer(view.viewport, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 230, 150)
      expect(view.offset().x).toBe(30)
    })

    it('goes on with a drag from where a zoom left it', () => {
      const view = render({ defaultZoom: 2 })
      pointer(view.viewport, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 220, 150)
      key(view.viewport, '+')
      const before = view.offset().x
      pointer(document, 'pointermove', 230, 150)
      expect(view.offset().x).toBeCloseTo(before + 10)
    })
  })

  describe('double tap and double click', () => {
    const tap = (target: Element, x: number, y: number) => {
      pointer(target, 'pointerdown', x, y)
      pointer(target, 'pointerup', x, y)
    }
    const dblclick = (target: Element, x: number) =>
      target.dispatchEvent(
        new MouseEvent('dblclick', { bubbles: true, clientX: x, clientY: HEIGHT / 2 }),
      )

    it('zooms about the point, says it, and goes back', () => {
      const onZoomChange = vi.fn()
      const view = render({ onZoomChange })
      dblclick(view.content, 300)
      expect(view.zoom()).toBe(2)
      expect(view.offset().x).toBe(-100)
      expect(text(view.status)).toBe('200%')
      expect(onZoomChange.mock.lastCall![1].reason).toBe('pointer')
      dblclick(view.content, 300)
      expect(view.zoom()).toBe(1)
    })

    it('takes a double tap once, though the browser sends a dblclick after it', () => {
      const view = render()
      tap(view.content, 200, 150)
      expect(view.zoom()).toBe(1)
      tap(view.content, 205, 150)
      dblclick(view.content, 205)
      expect(view.zoom()).toBe(2)
    })

    it('takes no two taps apart', () => {
      const view = render()
      tap(view.content, 100, 150)
      tap(view.content, 200, 150)
      expect(view.zoom()).toBe(1)
    })

    it('goes to the pixels of an image', () => {
      const content = document.createElement('img')
      lay(content, { naturalWidth: 1200, naturalHeight: 900 })
      const view = render({}, { content })
      dblclick(content, 200)
      expect(view.zoom()).toBe(3)
    })

    it('does nothing without doubleTapZoom', () => {
      const view = render({ doubleTapZoom: false })
      dblclick(view.content, 200)
      expect(view.zoom()).toBe(1)
    })
  })

  describe('Safari trackpad pinch', () => {
    const gesture = (target: Element, type: string, scale: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      return target.dispatchEvent(Object.assign(event, { scale, clientX: 200, clientY: 150 }))
    }

    it('zooms from the scale of the event and keeps the page', () => {
      const view = render()
      expect(gesture(view.viewport, 'gesturestart', 1)).toBe(false)
      gesture(view.viewport, 'gesturechange', 1.5)
      gesture(view.viewport, 'gesturechange', 2)
      expect(view.zoom()).toBe(2)
      gesture(view.viewport, 'gestureend', 2)
      expect(view.root.hasAttribute('data-pinching')).toBe(false)
    })

    it('follows wheelZoom, not pinchZoom', () => {
      const never = render({ wheelZoom: 'never' })
      expect(gesture(never.viewport, 'gesturestart', 1)).toBe(true)
      expect(gesture(never.viewport, 'gesturechange', 2)).toBe(true)
      expect(never.zoom()).toBe(1)
      const always = render({ pinchZoom: false })
      expect(gesture(always.viewport, 'gesturestart', 1)).toBe(false)
      gesture(always.viewport, 'gesturechange', 2)
      expect(always.zoom()).toBe(2)
    })

    it('follows pinchZoom for fingers', () => {
      const view = render({ wheelZoom: 'never' })
      pointer(view.viewport, 'pointerdown', 150, 150)
      pointer(view.viewport, 'pointerdown', 250, 150, { pointerId: 2 })
      expect(gesture(view.viewport, 'gesturestart', 1)).toBe(false)
      const without = render({ pinchZoom: false })
      pointer(without.viewport, 'pointerdown', 150, 150)
      expect(gesture(without.viewport, 'gesturestart', 1)).toBe(true)
    })

    it('is not taken twice where the fingers are pointers', () => {
      const view = render()
      pointer(view.viewport, 'pointerdown', 150, 150)
      pointer(view.viewport, 'pointerdown', 250, 150, { pointerId: 2 })
      gesture(view.viewport, 'gesturestart', 1)
      gesture(view.viewport, 'gesturechange', 3)
      expect(view.zoom()).toBe(1)
    })
  })

  describe('state', () => {
    it('waits for a controlled zoom, and then moves about the point asked for', () => {
      const onZoomChange = vi.fn()
      const view = render({ zoom: 1, onZoomChange })
      wheel(view.viewport, { deltaY: -100, ctrlKey: true, clientX: 300 })
      expect(onZoomChange).toHaveBeenCalledTimes(1)
      expect(view.zoom()).toBe(1)
      expect(view.offset().x).toBe(0)
      view.update({ zoom: onZoomChange.mock.calls[0][0] })
      expect(view.zoom()).toBeCloseTo(1.5)
      expect(view.offset().x).toBeCloseTo(-50)
    })

    it('gives a zoom of the app none of a request it left', () => {
      vi.useFakeTimers()
      const onPanChange = vi.fn()
      const view = render({ zoom: 1.5, onPanChange })
      wheel(view.viewport, { deltaY: -100, ctrlKey: true, clientX: 390 })
      vi.advanceTimersByTime(1000)
      view.update({ zoom: 2 })
      expect(view.zoom()).toBe(2)
      expect(view.offset().x).toBe(0)
      click(view.zoomIn)
      vi.advanceTimersByTime(1000)
      view.update({ zoom: 3 })
      expect(text(view.status)).toBe('')
      expect(onPanChange).not.toHaveBeenCalled()
    })

    it('keeps the point of a request the app rounds, or gives late', () => {
      vi.useFakeTimers()
      const view = render({ zoom: 1 })
      wheel(view.viewport, { deltaY: -90, ctrlKey: true, clientX: 300 })
      view.update({ zoom: 1.5 })
      expect(view.offset().x).toBeCloseTo(-50)
      click(view.zoomIn)
      vi.advanceTimersByTime(1000)
      view.update({ zoom: 2 })
      expect(text(view.status)).toBe('200%')
    })

    it('says a controlled zoom once it is applied', () => {
      const view = render({ zoom: 1 })
      click(view.zoomIn)
      expect(text(view.status)).toBe('')
      view.update({ zoom: 1.5 })
      expect(text(view.status)).toBe('150%')
      view.update({ zoom: 3 })
      expect(text(view.status)).toBe('150%')
    })

    it('keeps the zoom and the pan of a canceled change', () => {
      const view = render({
        defaultZoom: 2,
        onZoomChange: (_: number, details: { cancel(): void }) => details.cancel(),
      })
      click(view.pan.left)
      wheel(view.viewport, { deltaY: 100, ctrlKey: true, clientX: 0 })
      expect(view.zoom()).toBe(2)
      expect(view.offset()).toEqual({ x: 100, y: 0 })
      expect(key(view.viewport, 'Escape')).toBe(true)
    })

    it('takes nothing while disabled, and ends the gesture it was in', () => {
      const view = render({ defaultZoom: 2 })
      pointer(view.viewport, 'pointerdown', 200, 150)
      pointer(document, 'pointermove', 220, 150)
      expect(view.root.hasAttribute('data-panning')).toBe(true)
      view.update({ disabled: true })
      expect(view.root.hasAttribute('data-panning')).toBe(false)
      expect(view.root.hasAttribute('data-disabled')).toBe(true)
      expect(view.viewport.hasAttribute('tabindex')).toBe(false)
      expect(view.viewport.style.touchAction || '').toBe('')
      expect(view.reset.getAttribute('aria-disabled')).toBe('true')
      click(view.reset)
      key(view.viewport, '0')
      expect(wheel(view.viewport, { deltaY: 10 })).toBe(true)
      expect(wheel(view.viewport, { deltaY: 10, ctrlKey: true })).toBe(true)
      expect(view.zoom()).toBe(2)
      expect(view.offset().x).toBe(20)
    })

    it('gives the page one finger at fit and takes it while zoomed', () => {
      const view = render()
      expect(view.viewport.getAttribute('style')).toBe('touch-action: pan-x pan-y')
      click(view.zoomIn)
      expect(view.viewport.getAttribute('style')).toBe('touch-action: none')
    })

    it('stays inside the edges when the box shrinks, and in place while it is hidden', () => {
      const onPanChange = vi.fn()
      const view = render({ defaultZoom: 2, onPanChange })
      key(view.viewport, 'Home')
      expect(view.offset().x).toBe(200)
      lay(view.viewport, { clientWidth: 0, clientHeight: 0 })
      Resizes.fire()
      expect(view.offset().x).toBe(200)
      lay(view.viewport, { clientWidth: 200, clientHeight: 150 })
      lay(view.content, { offsetWidth: 200, offsetHeight: 150 })
      Resizes.fire()
      expect(view.offset().x).toBe(100)
      expect(onPanChange.mock.lastCall![1].reason).toBe('container-resize')
    })

    it('fits a new image', async () => {
      const onZoomChange = vi.fn()
      const content = document.createElement('img')
      content.setAttribute('src', 'data:,a')
      const view = render({ defaultZoom: 2, onZoomChange }, { content })
      key(view.viewport, 'Home')
      content.setAttribute('src', 'data:,a')
      await tick()
      expect(view.zoom()).toBe(2)
      content.setAttribute('src', 'data:,b')
      await tick()
      expect(view.zoom()).toBe(1)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
      expect(onZoomChange.mock.lastCall![1].reason).toBe('image-change')
    })

    it('centres again with Reset and Escape at a minZoom above 1', () => {
      const view = render({ minZoom: 2 })
      expect(view.reset.getAttribute('aria-disabled')).toBe('true')
      expect(key(view.viewport, 'Escape')).toBe(true)
      click(view.pan.left)
      expect(view.reset.getAttribute('aria-disabled')).toBe('false')
      click(view.reset)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
      expect(view.reset.getAttribute('aria-disabled')).toBe('true')
      click(view.pan.left)
      expect(key(view.viewport, 'Escape')).toBe(false)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
      expect(key(view.viewport, 'Escape')).toBe(true)
      click(view.zoomIn)
      click(view.pan.left)
      key(view.viewport, '0')
      expect(view.zoom()).toBe(2)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
    })

    it('fits a new srcset beside the same src, and keeps the sizes that came with it', async () => {
      const content = document.createElement('img')
      for (const [name, value] of Object.entries({
        src: 'data:,small',
        width: '800',
        height: '600',
        sizes: '50vw',
        srcset: 'data:,a 400w, data:,b 1600w',
      })) {
        content.setAttribute(name, value)
      }
      const view = render({}, { content })
      click(view.zoomIn)
      click(view.zoomIn)
      key(view.viewport, 'Home')
      expect(content.getAttribute('sizes')).toBe('800px')
      content.setAttribute('srcset', 'data:,c 400w, data:,d 1600w')
      await tick()
      expect(view.zoom()).toBe(1)
      expect(view.offset()).toEqual({ x: 0, y: 0 })
      expect(content.getAttribute('sizes')).toBe('50vw')
      click(view.zoomIn)
      expect(content.getAttribute('sizes')).toBe('600px')
      content.setAttribute('srcset', 'data:,e 400w, data:,f 1600w')
      content.setAttribute('sizes', '30vw')
      await tick()
      expect(content.getAttribute('sizes')).toBe('30vw')
    })

    it('asks for a larger candidate once a zoomed image is shown, and when the box grows', () => {
      const content = document.createElement('img')
      for (const [name, value] of Object.entries({
        width: '800',
        height: '600',
        srcset: 'data:,a 400w, data:,b 1600w',
      })) {
        content.setAttribute(name, value)
      }
      const container = document.body.appendChild(document.createElement('div'))
      container.style.display = 'none'
      const view = render({ defaultZoom: 2 }, { content, container, layout: false })
      expect(content.hasAttribute('sizes')).toBe(false)
      const show = (width: number, height: number) => {
        lay(view.viewport, { clientWidth: width, clientHeight: height })
        lay(content, { offsetWidth: width, offsetHeight: height })
      }
      show(400, 300)
      Resizes.fire()
      expect(content.getAttribute('sizes')).toBe('800px')
      show(600, 450)
      content.dispatchEvent(new Event('load'))
      expect(content.getAttribute('sizes')).toBe('1200px')
    })

    it('asks for a larger candidate while zoomed, and gives the sizes back', () => {
      const content = document.createElement('img')
      for (const [name, value] of Object.entries({
        width: '800',
        height: '600',
        sizes: '50vw',
        srcset: 'data:,a 400w, data:,b 1600w',
      })) {
        content.setAttribute(name, value)
      }
      const view = render({}, { content })
      expect(content.getAttribute('sizes')).toBe('50vw')
      click(view.zoomIn)
      click(view.zoomIn)
      expect(content.getAttribute('sizes')).toBe('800px')
      click(view.reset)
      expect(content.getAttribute('sizes')).toBe('800px')
      view.rebind()
      expect(content.getAttribute('sizes')).toBe('50vw')
    })

    it('is silent with an empty zoomStatus', () => {
      const view = render({ labels: { zoomStatus: '' } })
      click(view.zoomIn)
      expect(view.zoom()).toBe(1.5)
      expect(text(view.status)).toBe('')
    })
  })

  describe('actionsRef', () => {
    it('zooms, pans and resets, about a point when given', () => {
      const actionsRef = {
        current: null as import('../../src/zoomable-view').ZoomableViewActions | null,
      }
      const onZoomChange = vi.fn()
      const view = render({ actionsRef, onZoomChange })
      const actions = actionsRef.current!
      actions.zoomTo(2, { x: 300, y: 150 })
      expect(view.offset()).toEqual({ x: -100, y: 0 })
      expect(onZoomChange.mock.lastCall![1].reason).toBe('imperative-action')
      actions.panBy(30, 1000)
      expect(view.offset()).toEqual({ x: -70, y: 150 })
      actions.zoomIn()
      expect(view.zoom()).toBe(2.5)
      actions.zoomOut()
      actions.reset()
      expect(view.zoom()).toBe(1)
      view.unmount()
      cleanups.pop()
      expect(actionsRef.current).toBe(null)
    })
  })

  it('keeps the zoom and the pan when it is bound again', () => {
    const view = render({ defaultZoom: 2 })
    key(view.viewport, 'Home')
    view.rebind()
    expect(view.offset().x).toBe(200)
    key(view.viewport, 'ArrowRight')
    expect(view.offset().x).toBe(160)
    pointer(view.viewport, 'pointerdown', 200, 150)
    pointer(document, 'pointermove', 180, 150)
    expect(view.offset().x).toBe(140)
  })

  it('listens to nothing after it is unmounted', () => {
    const view = render({ defaultZoom: 2 })
    pointer(view.viewport, 'pointerdown', 200, 150)
    view.unmount()
    cleanups.pop()
    pointer(document, 'pointermove', 260, 150)
    expect(view.offset().x).toBe(0)
  })
})
