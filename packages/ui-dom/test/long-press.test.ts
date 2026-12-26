// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LongPressController } from '../src/long-press'
import type { LongPressParams } from '../src/long-press'

type PointerInit = Partial<PointerEventInit>

const pointer = (type: string, target: EventTarget, init: PointerInit = {}) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: 100,
    clientY: 100,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}
const fire = (target: EventTarget, type: string, init: EventInit = {}) => {
  const event = new Event(type, { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}
const contextMenu = (target: EventTarget, init: PointerInit = {}) => {
  const Constructor = init.pointerType === undefined ? MouseEvent : PointerEvent
  const event = new Constructor('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: 100,
    clientY: 100,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}
const click = (target: EventTarget, detail: number, pointerType?: string) => {
  const Constructor = pointerType === undefined ? MouseEvent : PointerEvent
  const event = new Constructor('click', { bubbles: true, cancelable: true, detail, pointerType })
  target.dispatchEvent(event)
  return event
}
const keydown = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  // A browser ignores `which` in the init.
  if (init.which) Object.defineProperty(event, 'which', { value: init.which })
  document.body.dispatchEvent(event)
  return event
}

describe('LongPressController', () => {
  const cleanups: (() => void)[] = []

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.replaceChildren()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  function setup(params: Partial<LongPressParams> = {}, parent: Element = document.body) {
    const element = document.createElement('div')
    parent.append(element)
    const calls = { onPressStart: vi.fn(), onLongPress: vi.fn(), onPressEnd: vi.fn() }
    const current: LongPressParams = { element, ...calls, ...params }
    const controller = new LongPressController(() => current)
    element.addEventListener('pointerdown', controller.onPointerDown)
    cleanups.push(() => controller.dispose())
    return { element, controller, current, ...calls }
  }

  it.each([{ pointerType: 'touch' }, { pointerType: 'pen' }])(
    'fires once at the delay for a $pointerType',
    ({ pointerType }) => {
      const { element, controller, onPressStart, onLongPress, onPressEnd } = setup()
      const down = pointer('pointerdown', element, { pointerType, clientX: 12, clientY: 34 })
      expect(controller.state).toBe('pressing')
      expect(onPressStart).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(499)
      expect(onLongPress).toHaveBeenCalledTimes(0)
      vi.advanceTimersByTime(1)
      expect(controller.state).toBe('held')
      expect(onLongPress.mock.calls).toEqual([[{ x: 12, y: 34, pointerType, event: down }]])

      vi.advanceTimersByTime(2000)
      expect(onLongPress).toHaveBeenCalledTimes(1)
      expect(onPressEnd).toHaveBeenCalledTimes(0)
      pointer('pointerup', element, { pointerType })
      expect(controller.state).toBe('idle')
      expect(onPressEnd).toHaveBeenCalledTimes(1)
    },
  )

  it('waits for its own delay', () => {
    const { element, onLongPress } = setup({ delay: 800 })
    pointer('pointerdown', element)
    vi.advanceTimersByTime(799)
    expect(onLongPress).toHaveBeenCalledTimes(0)
    vi.advanceTimersByTime(1)
    expect(onLongPress).toHaveBeenCalledTimes(1)
  })

  it('takes a mouse only when asked to', () => {
    const byDefault = setup()
    pointer('pointerdown', byDefault.element, { pointerType: 'mouse' })
    expect(byDefault.controller.state).toBe('idle')

    const { element, onLongPress } = setup({ pointerTypes: ['mouse'] })
    pointer('pointerdown', element, { pointerType: 'mouse' })
    vi.advanceTimersByTime(500)
    expect(onLongPress).toHaveBeenCalledTimes(1)
  })

  it.each([
    { name: 'another button', init: { button: 2 } },
    { name: 'a second finger', init: { isPrimary: false } },
  ])('does not start on $name', ({ init }) => {
    const { element, controller } = setup()
    pointer('pointerdown', element, init)
    expect(controller.state).toBe('idle')
    pointer('pointerdown', element)
    expect(controller.state).toBe('pressing')
  })

  it('keeps the platform menu of a press the content kept, not of the next one', () => {
    const { element, controller } = setup()
    const track = (event: PointerEvent) => controller.trackPointerDown(event)
    window.addEventListener('pointerdown', track)
    cleanups.push(() => window.removeEventListener('pointerdown', track))
    const ignored = (init: PointerInit) => {
      const event = new PointerEvent('contextmenu', { clientX: 100, clientY: 100, ...init })
      return controller.ignoresContextMenu(event)
    }
    const child = document.createElement('span')
    child.addEventListener('pointerdown', (event) => event.preventDefault())
    element.append(child)

    pointer('pointerdown', child)
    expect(ignored({ pointerType: 'touch' })).toBe(true)
    expect(ignored({ pointerType: 'mouse' })).toBe(false)
    pointer('pointerdown', element)
    pointer('pointercancel', element)
    expect(ignored({ pointerType: 'touch' })).toBe(false)
    pointer('pointerdown', child, { pointerType: 'pen', button: 2 })
    expect(ignored({ pointerType: 'pen' })).toBe(false)
  })

  it('does not start on a press a child prevented, or while disabled', () => {
    const { element, controller, current } = setup()
    const child = document.createElement('span')
    child.addEventListener('pointerdown', (event) => event.preventDefault())
    element.append(child)
    pointer('pointerdown', child)
    expect(controller.state).toBe('idle')
    current.disabled = true
    pointer('pointerdown', element)
    expect(controller.state).toBe('idle')
    current.disabled = false
    pointer('pointerdown', element)
    expect(controller.state).toBe('pressing')
  })

  describe('ends before the delay', () => {
    it.each([
      {
        name: 'the release',
        reason: 'release',
        act: (el: Element) => pointer('pointerup', el),
      },
      {
        name: 'a move past the tolerance',
        reason: 'move',
        act: (el: Element) => pointer('pointermove', el, { clientX: 108, clientY: 108 }),
      },
      {
        name: 'a scroll of an ancestor',
        reason: 'scroll',
        act: (el: Element) => fire(el.parentElement!, 'scroll', { bubbles: false }),
      },
      {
        name: 'a scroll of the page',
        reason: 'scroll',
        act: () => fire(document, 'scroll'),
      },
      {
        name: 'a second pointer anywhere',
        reason: 'multi-touch',
        act: () => pointer('pointerdown', document.body, { pointerId: 2, isPrimary: false }),
      },
      {
        name: 'pointercancel',
        reason: 'cancel',
        act: (el: Element) => pointer('pointercancel', el),
      },
      { name: 'Escape', reason: 'cancel', act: () => keydown('Escape') },
      { name: 'the window losing focus', reason: 'cancel', act: () => fire(window, 'blur') },
      {
        name: 'the page being hidden',
        reason: 'cancel',
        act: () => {
          vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
          fire(document, 'visibilitychange')
        },
      },
    ])('on $name', ({ reason, act }) => {
      const scroller = document.createElement('div')
      document.body.append(scroller)
      const { element, controller, onLongPress, onPressEnd } = setup({}, scroller)
      pointer('pointerdown', element)
      vi.advanceTimersByTime(499)
      expect(controller.state).toBe('pressing')
      act(element)
      expect(controller.state).toBe('idle')
      vi.advanceTimersByTime(1000)
      expect(onLongPress).toHaveBeenCalledTimes(0)
      expect(onPressEnd).toHaveBeenCalledTimes(1)
      expect(onPressEnd.mock.calls[0][0]).toMatchObject({ reason, held: false })
    })

    it.each([
      {
        name: 'a move within the tolerance',
        act: (el: Element) => pointer('pointermove', el, { clientX: 107, clientY: 107 }),
      },
      {
        name: 'a move of another pointer',
        act: (el: Element) => pointer('pointermove', el, { pointerId: 9, clientX: 300 }),
      },
      {
        name: 'a scroll of something else',
        act: () => {
          const other = document.createElement('div')
          document.body.append(other)
          fire(other, 'scroll', { bubbles: false })
        },
      },
      {
        name: 'Escape with legacy composition',
        act: () => keydown('Escape', { which: 229 }),
      },
      {
        name: 'Escape in a composition',
        act: () => keydown('Escape', { isComposing: true }),
      },
    ])('but not on $name', ({ act }) => {
      const { element, onLongPress } = setup()
      pointer('pointerdown', element)
      act(element)
      vi.advanceTimersByTime(500)
      expect(onLongPress).toHaveBeenCalledTimes(1)
    })
  })

  it('follows its own moveTolerance', () => {
    const { element, controller } = setup({ moveTolerance: 30 })
    pointer('pointerdown', element)
    pointer('pointermove', element, { clientX: 130 })
    expect(controller.state).toBe('pressing')
    pointer('pointermove', element, { clientX: 131 })
    expect(controller.state).toBe('idle')
  })

  it('keeps an Escape that ends a pending press from the rest of the page, and no other', () => {
    const { element } = setup()
    const onKeyDown = vi.fn()
    document.addEventListener('keydown', onKeyDown)
    cleanups.push(() => document.removeEventListener('keydown', onKeyDown))

    pointer('pointerdown', element)
    expect(keydown('Escape').defaultPrevented).toBe(true)
    expect(onKeyDown).toHaveBeenCalledTimes(0)

    pointer('pointerdown', element)
    vi.advanceTimersByTime(500)
    expect(keydown('Escape').defaultPrevented).toBe(false)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('keeps a held press through a second pointer, and ends it when its release got lost', () => {
    const { element, controller, onPressEnd } = setup()
    pointer('pointerdown', element)
    vi.advanceTimersByTime(500)
    pointer('pointerdown', document.body, { pointerId: 2, isPrimary: false })
    pointer('pointerup', document.body, { pointerId: 2, isPrimary: false })
    expect(controller.state).toBe('held')
    expect(onPressEnd).toHaveBeenCalledTimes(0)

    pointer('pointerdown', document.body, { pointerId: 3 })
    expect(controller.state).toBe('idle')
    expect(onPressEnd).toHaveBeenCalledTimes(1)
  })

  it('keeps a held press through a move and a scroll', () => {
    const { element, controller } = setup()
    pointer('pointerdown', element)
    vi.advanceTimersByTime(500)
    pointer('pointermove', element, { clientX: 300 })
    fire(document, 'scroll')
    expect(controller.state).toBe('held')
  })

  it.each([
    { name: 'over the element', clientX: 150, inside: true },
    { name: 'off the element', clientX: 250, inside: false },
  ])('reports a release $name', ({ clientX, inside }) => {
    const { element, onPressEnd } = setup()
    element.getBoundingClientRect = () => new DOMRect(50, 50, 150, 100)
    pointer('pointerdown', element)
    vi.advanceTimersByTime(500)
    const up = pointer('pointerup', document.body, { clientX })
    expect(onPressEnd.mock.calls).toEqual([[{ reason: 'release', held: true, inside, event: up }]])
  })

  describe('the platform menu', () => {
    it('is the long press when it comes before the delay', () => {
      const { element, onLongPress } = setup()
      pointer('pointerdown', element)
      vi.advanceTimersByTime(400)
      const event = contextMenu(element)
      expect(event.defaultPrevented).toBe(true)
      expect(onLongPress).toHaveBeenCalledTimes(1)
      expect(onLongPress.mock.calls[0][0]).toMatchObject({ x: 100, y: 100, event })
      vi.advanceTimersByTime(1000)
      expect(onLongPress).toHaveBeenCalledTimes(1)
    })

    it('is prevented after the delay, until the next press', () => {
      const { element, onLongPress } = setup()
      pointer('pointerdown', element)
      vi.advanceTimersByTime(500)
      expect(contextMenu(element).defaultPrevented).toBe(true)
      pointer('pointerup', element)
      expect(contextMenu(element).defaultPrevented).toBe(true)
      expect(onLongPress).toHaveBeenCalledTimes(1)

      pointer('pointerdown', document.body, { pointerType: 'mouse' })
      expect(contextMenu(element).defaultPrevented).toBe(false)
    })

    it('is prevented after a move canceled the press, and comes back with a key', () => {
      const { element, onLongPress } = setup()
      pointer('pointerdown', element)
      pointer('pointermove', element, { clientX: 112 })
      expect(contextMenu(element).defaultPrevented).toBe(true)
      expect(onLongPress).toHaveBeenCalledTimes(0)

      keydown('ContextMenu')
      expect(contextMenu(element, { pointerType: '' }).defaultPrevented).toBe(false)
    })

    it('is let through a while after the pointer of a canceled press went up', () => {
      const { element } = setup()
      pointer('pointerdown', element)
      pointer('pointermove', element, { clientX: 112 })
      vi.advanceTimersByTime(5000)
      expect(contextMenu(element, { pointerType: 'touch' }).defaultPrevented).toBe(true)
      pointer('pointerup', element)
      vi.advanceTimersByTime(499)
      expect(contextMenu(element, { pointerType: 'touch' }).defaultPrevented).toBe(true)
      vi.advanceTimersByTime(1)
      expect(contextMenu(element, { pointerType: 'touch' }).defaultPrevented).toBe(false)
    })

    it.each([
      { name: 'a keyboard', init: { pointerType: '' } },
      { name: 'a mouse', init: { pointerType: 'mouse' } },
      { name: 'a plain MouseEvent somewhere else', init: { clientX: 300 } },
    ])('of $name ends a pending press and stays', ({ init }) => {
      const { element, controller, onLongPress } = setup()
      pointer('pointerdown', element)
      expect(controller.state).toBe('pressing')
      expect(contextMenu(document.body, init).defaultPrevented).toBe(false)
      expect(controller.state).toBe('idle')
      vi.advanceTimersByTime(1000)
      expect(onLongPress).toHaveBeenCalledTimes(0)
    })

    it('ends a mouse press and stays', () => {
      const { element, controller } = setup({ pointerTypes: ['mouse'] })
      pointer('pointerdown', element, { pointerType: 'mouse' })
      expect(contextMenu(element).defaultPrevented).toBe(false)
      expect(controller.state).toBe('idle')
    })
  })

  describe('the click after a hold', () => {
    const hold = () => {
      const result = setup()
      const onClick = vi.fn()
      const child = document.createElement('button')
      child.addEventListener('click', onClick)
      result.element.append(child)
      pointer('pointerdown', child)
      vi.advanceTimersByTime(500)
      pointer('pointerup', child)
      return { ...result, child, onClick }
    }

    it('is swallowed once', () => {
      const { child, onClick } = hold()
      expect(click(child, 1).defaultPrevented).toBe(true)
      expect(onClick).toHaveBeenCalledTimes(0)
      click(child, 1)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('is swallowed after a mouse went down while the pointer was held', () => {
      const { element } = setup()
      const onClick = vi.fn()
      element.addEventListener('click', onClick)
      pointer('pointerdown', element, { pointerType: 'pen' })
      vi.advanceTimersByTime(500)
      pointer('pointerdown', document.body, { pointerType: 'mouse', pointerId: 5 })
      click(element, 1, 'mouse')
      expect(onClick).toHaveBeenCalledTimes(1)
      pointer('pointerup', element, { pointerType: 'pen' })
      click(element, 1, 'pen')
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('is let through when it comes from a keyboard or a screen reader', () => {
      const { child, onClick } = hold()
      click(child, 0)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('is let through when it belongs to the next tap', () => {
      const { child, onClick } = hold()
      pointer('pointerdown', child)
      pointer('pointerup', child)
      click(child, 1)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('is let through after a tap that was no hold', () => {
      const { element } = setup()
      const onClick = vi.fn()
      element.addEventListener('click', onClick)
      pointer('pointerdown', element)
      vi.advanceTimersByTime(100)
      pointer('pointerup', element)
      click(element, 1)
      expect(onClick).toHaveBeenCalledTimes(1)
    })
  })

  it('stops the scroll and the text selection of a touch', () => {
    const { element } = setup()
    pointer('pointerdown', element)
    expect(fire(element, 'selectstart').defaultPrevented).toBe(true)
    expect(fire(document.body, 'selectstart').defaultPrevented).toBe(false)
    expect(fire(element, 'touchmove').defaultPrevented).toBe(false)
    vi.advanceTimersByTime(500)
    expect(fire(element, 'touchmove').defaultPrevented).toBe(true)
    pointer('pointerup', element)
    expect(fire(element, 'touchmove').defaultPrevented).toBe(false)
    expect(fire(element, 'selectstart').defaultPrevented).toBe(false)
  })

  it('gives the press to the innermost controller', () => {
    const outer = setup()
    const inner = setup({}, outer.element)
    pointer('pointerdown', inner.element)
    expect(outer.controller.state).toBe('idle')
    vi.advanceTimersByTime(500)
    expect(inner.onLongPress).toHaveBeenCalledTimes(1)
    expect(outer.onLongPress).toHaveBeenCalledTimes(0)

    inner.current.disabled = true
    pointer('pointerup', inner.element)
    pointer('pointerdown', inner.element)
    vi.advanceTimersByTime(500)
    expect(outer.onLongPress).toHaveBeenCalledTimes(1)
  })

  it('cancels when it became disabled, on cancel and on dispose', () => {
    const { element, controller, current, onLongPress, onPressEnd } = setup()
    pointer('pointerdown', element)
    current.disabled = true
    vi.advanceTimersByTime(500)
    expect(controller.state).toBe('idle')
    current.disabled = false

    pointer('pointerdown', element)
    controller.cancel()
    pointer('pointerdown', element)
    controller.dispose()
    vi.advanceTimersByTime(500)
    expect(onLongPress).toHaveBeenCalledTimes(0)
    expect(onPressEnd.mock.calls.map(([details]) => details.reason)).toEqual([
      'cancel',
      'cancel',
      'cancel',
    ])
  })

  it('listens on the document only from the press on, and leaves nothing behind', () => {
    const added = vi.spyOn(document, 'addEventListener')
    const { element, controller } = setup()
    expect(added).toHaveBeenCalledTimes(0)
    pointer('pointerdown', element)
    expect(added.mock.calls.length).toBeGreaterThan(0)
    vi.advanceTimersByTime(500)
    controller.dispose()
    expect(
      added.mock.calls.every(
        ([, , options]) => (options as AddEventListenerOptions).signal!.aborted,
      ),
    ).toBe(true)
  })
})
