// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { WIDTHS, renderSwipeActions } from '../swipe-actions-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const active = () => document.activeElement
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

interface PointerInit {
  x?: number
  y?: number
  time?: number
  type?: string
  id?: number
  button?: number
  buttons?: number
  isPrimary?: boolean
}

/** jsdom's pointer events have no `timeStamp` of their own, which the velocity needs. */
function pointer(target: Element | Document, name: string, init: PointerInit = {}) {
  const { x = 0, y = 0, time = 1, type = 'touch', id = 1, button = 0 } = init
  const { buttons = name === 'pointerup' ? 0 : 1, isPrimary = true } = init
  const event = new MouseEvent(name, {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: x,
    clientY: y,
    button,
    buttons,
  })
  for (const [key, value] of Object.entries({
    pointerId: id,
    pointerType: type,
    isPrimary,
    timeStamp: time,
  })) {
    Object.defineProperty(event, key, { value })
  }
  target.dispatchEvent(event)
  return event
}

const click = (target: Element, detail = 1) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail })
  target.dispatchEvent(event)
  return event
}

const FROM = 200

/** Moves `target` slowly through `deltas` and holds, so only the distance counts. */
function drag(target: Element, deltas: number[], init: PointerInit = {}) {
  const at = (x: number, time: number) => ({ ...init, x: FROM + x, time })
  let time = 1000
  pointer(target, 'pointerdown', at(0, time))
  for (const delta of deltas) pointer(target, 'pointermove', at(delta, (time += 100)))
  const last = deltas.at(-1)!
  return {
    release: () => pointer(target, 'pointerup', at(last, time + 500)),
    cancel: () => pointer(target, 'pointercancel', at(last, time + 500)),
  }
}
const swipe = (target: Element, delta: number, init?: PointerInit) =>
  drag(target, [delta / 2, delta], init).release()

describe.skipIf(!isJSDOM)('swipeActionsPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/swipe-actions')
  let resetWarnings: () => void
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/swipe-actions')
    // After `loadKernel`, which resets the modules: the copy the primitive warns with.
    ;({ reset: resetWarnings } = await import('@hamur/ui-utils/warn'))
  })
  beforeEach(() => {
    resetWarnings()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
    width.mockImplementation(function (this: HTMLElement) {
      const { slot, side } = this.dataset
      if (slot === 'swipe-actions') return WIDTHS.root
      return slot === 'swipe-actions-actions' ? WIDTHS[side as 'start' | 'end'] : 0
    })
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })
  const render = (given: Parameters<typeof renderSwipeActions>[2] = {}) => {
    const rendered = renderSwipeActions(k, module.swipeActionsPrimitive, given)
    cleanups.push(rendered.unmount)
    return rendered
  }
  const outside = () => {
    const button = document.createElement('button')
    document.body.append(button)
    return button
  }
  const reasons = (spy: ReturnType<typeof vi.fn>) =>
    spy.mock.calls.map(([side, details]) => [side, details.reason])

  describe('attributes', () => {
    it('writes the open side on every part that shows it', () => {
      const row = render({ options: { defaultOpenSide: 'end' } })
      expect(row.root.dataset.open).toBe('end')
      expect(row.content.dataset.open).toBe('end')
      expect(row.endActions.dataset.open).toBe('')
      expect(row.startActions!.dataset.open).toBe(undefined)
      expect(row.trigger.dataset.open).toBe('')
      expect(row.trigger.getAttribute('aria-expanded')).toBe('true')
      expect(row.trigger.getAttribute('aria-controls')).toBe('end-actions')
      expect(row.offset()).toBe('-160px')
      expect(row.root.style.getPropertyValue('--swipe-actions-size')).toBe('160px')
      expect(row.root.style.getPropertyValue('--swipe-actions-progress')).toBe('1')
    })

    it('keeps the covered Actions in the tab order and the accessibility tree', () => {
      const row = render()
      expect(row.offset()).toBe('0px')
      for (const element of [row.startActions!, row.endActions, row.archive, row.remove]) {
        for (const name of ['inert', 'aria-hidden', 'hidden']) {
          expect(element.hasAttribute(name)).toBe(false)
        }
      }
      expect(row.archive.tabIndex).toBe(0)
    })

    it('leaves vertical panning to the browser and sideways drags to the row', () => {
      const { content } = render()
      expect(content.getAttribute('style')).toBe('touch-action:pan-y pinch-zoom')
      expect(content.getAttribute('data-base-ui-swipe-ignore')).toBe('x')
    })

    it('mirrors the offset right to left', () => {
      const rtl = document.createElement('div')
      rtl.style.direction = 'rtl'
      document.body.append(rtl)
      const row = render({ options: { defaultOpenSide: 'end' }, container: rtl })
      row.root.style.direction = 'rtl'
      row.instance.api.actions.close()
      row.instance.api.actions.open('end')
      expect(row.offset()).toBe('160px')
      row.instance.api.actions.close()
      swipe(row.content, 100)
      expect(row.openSide()).toBe('end')
    })

    it('renders an open side on the server', () => {
      const instance = k.kernel.createInstance(module.swipeActionsPrimitive, {
        host: { env: 'server' },
        options: { defaultOpenSide: 'start' },
      })
      expect(instance.part('root').evaluate().attrs['data-open']).toBe('start')
      expect(
        instance.part('trigger', { side: 'start' } as never).evaluate({ side: 'start' }).attrs,
      ).toMatchObject({ 'aria-expanded': 'true', 'aria-controls': undefined })
    })
  })

  describe('swipe', () => {
    it('moves the Content with the pointer and opens past half of the width', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { onOpenSideChange } })
      const gesture = drag(row.link, [-50, -100])
      expect(row.root.dataset.swiping).toBe('')
      expect(row.offset()).toBe('-100px')
      expect(row.root.style.getPropertyValue('--swipe-actions-progress')).toBe('0.625')
      expect(onOpenSideChange).not.toHaveBeenCalled()
      gesture.release()
      expect(row.root.dataset.swiping).toBe(undefined)
      expect(row.offset()).toBe('-160px')
      expect(reasons(onOpenSideChange)).toEqual([['end', 'swipe']])
    })

    it('goes back when released before half', () => {
      const row = render()
      const gesture = drag(row.link, [-40, -70])
      expect(row.offset()).toBe('-70px')
      gesture.release()
      expect(row.openSide()).toBe(null)
      expect(row.offset()).toBe('0px')
    })

    it('opens the other side and closes an open one', () => {
      const row = render()
      swipe(row.link, 60)
      expect(row.openSide()).toBe('start')
      swipe(row.link, -60)
      expect(row.openSide()).toBe(null)
    })

    it('opens on a short flick', () => {
      const row = render()
      pointer(row.link, 'pointerdown', { x: 200, time: 1000 })
      pointer(row.link, 'pointermove', { x: 190, time: 1010 })
      pointer(row.link, 'pointermove', { x: 175, time: 1020 })
      pointer(row.link, 'pointerup', { x: 175, time: 1022 })
      expect(row.openSide()).toBe('end')
    })

    it('leaves a press that goes down first to the scroll, for good', () => {
      const row = render()
      pointer(row.link, 'pointerdown', { x: 200, y: 100, time: 1000 })
      pointer(row.link, 'pointermove', { x: 198, y: 110, time: 1100 })
      pointer(row.link, 'pointermove', { x: 60, y: 112, time: 1200 })
      expect(row.root.dataset.swiping).toBe(undefined)
      pointer(row.link, 'pointerup', { x: 60, y: 112, time: 1300 })
      expect(row.openSide()).toBe(null)
    })

    it('captures the pointer only once the swipe is claimed', () => {
      const row = render()
      const capture = vi.fn()
      row.content.setPointerCapture = capture
      const gesture = drag(row.link, [-5])
      expect(capture).not.toHaveBeenCalled()
      gesture.release()
      drag(row.link, [-5, -10]).release()
      expect(capture).toHaveBeenCalledTimes(1)
    })

    it('cancels a claimed swipe when the content loses capture', () => {
      const row = render()
      const gesture = drag(row.link, [-100])
      pointer(row.content, 'lostpointercapture')
      gesture.release()
      expect(row.openSide()).toBe(null)
    })

    it('goes back to where it was when the browser takes the pointer', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { onOpenSideChange, defaultOpenSide: 'end' } })
      const gesture = drag(row.link, [100])
      expect(row.offset()).toBe('-60px')
      gesture.cancel()
      expect(row.offset()).toBe('-160px')
      expect(row.root.dataset.swiping).toBe(undefined)
      expect(onOpenSideChange).not.toHaveBeenCalled()
    })

    it('ignores the moves of another pointer', () => {
      const row = render()
      const gesture = drag(row.link, [-100])
      pointer(row.link, 'pointerdown', { x: 300, id: 2 })
      pointer(row.link, 'pointermove', { x: 20, id: 2 })
      expect(row.offset()).toBe('-100px')
      gesture.release()
      expect(row.openSide()).toBe('end')
    })

    it('does not start from a second finger', () => {
      const row = render()
      swipe(row.link, -150, { id: 2, isPrimary: false })
      expect(row.openSide()).toBe(null)
      swipe(row.link, -150)
      expect(row.openSide()).toBe('end')
    })

    it('starts again after a press on a field whose release never came', () => {
      const row = render()
      const mouse = { type: 'mouse' }
      pointer(row.input, 'pointerdown', { ...mouse, x: 200 })
      swipe(row.link, -150, mouse)
      expect(row.openSide()).toBe('end')
    })

    it('forgets a press on a field once the mouse moves without its button', () => {
      const row = render({ options: { defaultOpenSide: 'end' } })
      const mouse = { type: 'mouse', x: 200 }
      pointer(row.input, 'pointerdown', mouse)
      pointer(document, 'pointermove', { ...mouse, buttons: 0 })
      row.link.focus()
      expect(row.openSide()).toBe(null)
    })

    const refuse: {
      name: string
      target(row: ReturnType<typeof render>): Element
      init?: object
    }[] = [
      { name: 'an input', target: (row) => row.input },
      {
        name: 'an ignored subtree',
        target: (row) => {
          const box = document.createElement('div')
          box.setAttribute('data-base-ui-swipe-ignore', '')
          row.content.append(box)
          return box
        },
      },
      { name: 'another button', target: (row) => row.link, init: { button: 2, type: 'mouse' } },
      {
        name: 'text that is selected',
        target: (row) => {
          window.getSelection()!.selectAllChildren(row.link)
          cleanups.push(() => window.getSelection()!.removeAllRanges())
          return row.link
        },
      },
    ]
    it.each(refuse)('does not start from $name', ({ target, init }) => {
      const row = render()
      swipe(target(row), -150, init)
      expect(row.openSide()).toBe(null)
      window.getSelection()!.removeAllRanges()
      swipe(row.link, -150)
      expect(row.openSide()).toBe('end')
    })

    it('leaves a touch at the edge of the screen to the browser, not a mouse', () => {
      const row = render()
      const from = (type: string) => {
        pointer(row.link, 'pointerdown', { x: 5, time: 1000, type })
        pointer(row.link, 'pointermove', { x: 70, time: 1500, type })
        pointer(row.link, 'pointerup', { x: 70, time: 2000, type })
      }
      from('touch')
      expect(row.openSide()).toBe(null)
      from('mouse')
      expect(row.openSide()).toBe('start')
    })

    it('ends when the button of the mouse was released elsewhere', () => {
      const row = render()
      drag(row.link, [-100], { type: 'mouse' })
      const move = new MouseEvent('pointermove', { bubbles: true, clientX: 90, buttons: 0 })
      Object.defineProperties(move, { pointerId: { value: 1 }, pointerType: { value: 'mouse' } })
      row.link.dispatchEvent(move)
      expect(row.root.dataset.swiping).toBe(undefined)
      expect(row.offset()).toBe('0px')
    })

    it('goes back when the app cancels the change', () => {
      const row = render({
        options: {
          onOpenSideChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
      })
      swipe(row.link, -150)
      expect(row.openSide()).toBe(null)
      expect(row.offset()).toBe('0px')
    })

    it('follows a controlled side', () => {
      const row = render({ options: { openSide: null } })
      swipe(row.link, -150)
      expect(row.offset()).toBe('0px')
      row.update({ openSide: 'end' })
      expect(row.offset()).toBe('-160px')
    })

    it('starts no text selection once it is claimed', () => {
      const row = render()
      const start = () => {
        const event = new Event('selectstart', { bubbles: true, cancelable: true })
        row.link.dispatchEvent(event)
        return event.defaultPrevented
      }
      const gesture = drag(row.link, [-4])
      expect(start()).toBe(false)
      pointer(row.link, 'pointermove', { x: FROM - 20, time: 1200 })
      expect(start()).toBe(true)
      gesture.release()
      expect(start()).toBe(false)
    })

    it('stops the native drag of a link, not of an element that is draggable', () => {
      const row = render()
      const start = () => {
        const event = new Event('dragstart', { bubbles: true, cancelable: true })
        row.link.dispatchEvent(event)
        return event.defaultPrevented
      }
      expect(start()).toBe(false)
      pointer(row.link, 'pointerdown', { x: 200, type: 'mouse' })
      expect(start()).toBe(true)
      row.link.setAttribute('draggable', 'true')
      expect(start()).toBe(false)
    })
  })

  describe('clicks', () => {
    it('takes the click that ends a swipe, and only that one', () => {
      const row = render()
      const onClick = vi.fn()
      row.link.addEventListener('click', onClick)
      drag(row.link, [-20, -40], { type: 'mouse' }).release()
      expect(click(row.link).defaultPrevented).toBe(true)
      expect(onClick).not.toHaveBeenCalled()
      expect(click(row.link).defaultPrevented).toBe(false)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('keeps the click of a press that did not become a swipe', () => {
      const row = render()
      const onClick = vi.fn()
      row.link.addEventListener('click', onClick)
      drag(row.link, [-4]).release()
      click(row.link)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('does not take a click made without a pointer after a swipe', () => {
      const row = render()
      const onClick = vi.fn()
      row.link.addEventListener('click', onClick)
      drag(row.link, [-20, -40]).release()
      click(row.link, 0)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('closes an open row on a press on its Content, which does nothing else', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { defaultOpenSide: 'end', onOpenSideChange } })
      const onClick = vi.fn()
      row.link.addEventListener('click', onClick)
      pointer(row.link, 'pointerdown', { x: 100 })
      row.link.focus()
      pointer(row.link, 'pointerup', { x: 100 })
      expect(row.openSide()).toBe('end')
      expect(click(row.link).defaultPrevented).toBe(true)
      expect(onClick).not.toHaveBeenCalled()
      expect(reasons(onOpenSideChange)).toEqual([[null, 'outside-press']])
      pointer(row.link, 'pointerdown', { x: 100 })
      pointer(row.link, 'pointerup', { x: 100 })
      click(row.link)
      expect(onClick).toHaveBeenCalledTimes(1)
    })
  })

  describe('full swipe', () => {
    it('arms past the threshold, disarms on the way back and clicks once on release', () => {
      const onClick = vi.fn()
      const row = render({ remove: { fullSwipe: true, onClick } })
      const gesture = drag(row.link, [-100, -250])
      expect(row.root.dataset.fullSwipe).toBe('end')
      expect(row.endActions.dataset.fullSwipe).toBe('')
      expect(row.remove.dataset.fullSwipe).toBe('')
      expect(row.archive.dataset.fullSwipe).toBe(undefined)
      pointer(row.link, 'pointermove', { x: FROM - 230, time: 1300 })
      expect(row.remove.dataset.fullSwipe).toBe(undefined)
      pointer(row.link, 'pointermove', { x: FROM - 250, time: 1400 })
      expect(onClick).not.toHaveBeenCalled()
      gesture.release()
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(row.remove.dataset.fullSwipe).toBe(undefined)
      expect(row.offset()).toBe('0px')
      expect(row.openSide()).toBe(null)
    })

    it('closes an open row as a click on the action does', () => {
      const onOpenSideChange = vi.fn()
      const row = render({
        options: { defaultOpenSide: 'end', onOpenSideChange },
        remove: { fullSwipe: true },
      })
      swipe(row.link, -100)
      expect(reasons(onOpenSideChange)).toEqual([[null, 'item-press']])
    })

    it('runs nothing when the pointer is canceled', () => {
      const onClick = vi.fn()
      const row = render({ remove: { fullSwipe: true, onClick } })
      const gesture = drag(row.link, [-100, -300])
      expect(row.remove.dataset.fullSwipe).toBe('')
      gesture.cancel()
      expect(onClick).not.toHaveBeenCalled()
    })

    it('runs nothing after a second finger, which disarms it at once', () => {
      const onClick = vi.fn()
      const row = render({ remove: { fullSwipe: true, onClick } })
      const gesture = drag(row.link, [-100, -300])
      expect(row.remove.dataset.fullSwipe).toBe('')
      pointer(document, 'pointerdown', { id: 2, isPrimary: false })
      expect(row.remove.dataset.fullSwipe).toBe(undefined)
      pointer(row.link, 'pointermove', { x: FROM - 320, time: 1300 })
      gesture.release()
      expect(onClick).not.toHaveBeenCalled()
      expect(row.openSide()).toBe('end')
    })

    it.each([
      { name: 'another action has `fullSwipe`', archive: { fullSwipe: true }, remove: {} },
      { name: 'the action is disabled', archive: {}, remove: { fullSwipe: true, disabled: true } },
      { name: 'the action has no `fullSwipe`', archive: {}, remove: {} },
    ])('runs nothing when $name since it was armed', (next) => {
      const onArchive = vi.fn()
      const onRemove = vi.fn()
      const row = render({
        archive: { onClick: onArchive },
        remove: { fullSwipe: true, onClick: onRemove },
      })
      const gesture = drag(row.link, [-100, -300])
      expect(row.remove.dataset.fullSwipe).toBe('')
      row.updateAction('archive', { fullSwipe: false, ...next.archive })
      row.updateAction('remove', { fullSwipe: false, ...next.remove })
      gesture.release()
      expect(onArchive).not.toHaveBeenCalled()
      expect(onRemove).not.toHaveBeenCalled()
      expect(row.openSide()).toBe('end')
    })

    it('marks the action that has `fullSwipe` now as the swipe goes on', () => {
      const onArchive = vi.fn()
      const row = render({ archive: { onClick: onArchive }, remove: { fullSwipe: true } })
      const gesture = drag(row.link, [-100, -300])
      row.updateAction('archive', { fullSwipe: true })
      row.updateAction('remove', { fullSwipe: false })
      pointer(row.link, 'pointermove', { x: FROM - 301, time: 1300 })
      expect(row.archive.dataset.fullSwipe).toBe('')
      expect(row.remove.dataset.fullSwipe).toBe(undefined)
      gesture.release()
      expect(onArchive).toHaveBeenCalledTimes(1)
    })

    it.each([
      { name: 'without `fullSwipe`', remove: {} },
      { name: 'for a disabled action', remove: { fullSwipe: true, disabled: true } },
    ])('only opens the side $name', ({ remove }) => {
      const onClick = vi.fn()
      const row = render({ remove: { ...remove, onClick } })
      swipe(row.link, -300)
      expect(onClick).not.toHaveBeenCalled()
      expect(row.openSide()).toBe('end')
    })

    it('arms by `fullSwipeThreshold`', () => {
      const row = render({ options: { fullSwipeThreshold: 0.8 }, remove: { fullSwipe: true } })
      const gesture = drag(row.link, [-100, -310])
      expect(row.root.dataset.fullSwipe).toBe(undefined)
      pointer(row.link, 'pointermove', { x: FROM - 320, time: 1300 })
      expect(row.root.dataset.fullSwipe).toBe('end')
      gesture.cancel()
    })
  })

  describe('actions', () => {
    it('closes after a click, unless `closeOnClick` is off', () => {
      const onOpenSideChange = vi.fn()
      const row = render({
        options: { defaultOpenSide: 'end', onOpenSideChange },
        archive: { closeOnClick: false },
      })
      click(row.archive)
      expect(row.openSide()).toBe('end')
      click(row.remove)
      expect(reasons(onOpenSideChange)).toEqual([[null, 'item-press']])
    })

    it('opens the side of the action that gets focus', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { onOpenSideChange } })
      row.archive.focus()
      expect(row.offset()).toBe('-160px')
      row.pin!.focus()
      expect(row.offset()).toBe('80px')
      expect(reasons(onOpenSideChange)).toEqual([
        ['end', 'focus-in'],
        ['start', 'focus-in'],
      ])
    })
  })

  describe('trigger', () => {
    it('opens its side, moves focus to the first action, and closes', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { onOpenSideChange } })
      row.trigger.focus()
      click(row.trigger, 0)
      expect(row.openSide()).toBe('end')
      expect(active()).toBe(row.archive)
      row.trigger.focus()
      expect(row.openSide()).toBe('end')
      pointer(row.trigger, 'pointerdown')
      pointer(row.trigger, 'pointerup')
      click(row.trigger)
      expect(row.openSide()).toBe(null)
      expect(reasons(onOpenSideChange)).toEqual([
        ['end', 'trigger-press'],
        [null, 'trigger-press'],
      ])
    })

    it('opens the start side with `side`', () => {
      const row = render({ trigger: { side: 'start' } })
      click(row.trigger)
      expect(row.openSide()).toBe('start')
      expect(active()).toBe(row.pin)
    })

    it('moves no focus when a swipe opens the row', () => {
      const row = render()
      row.trigger.focus()
      swipe(row.link, -100)
      expect(row.openSide()).toBe('end')
      expect(active()).toBe(row.trigger)
    })

    it('moves no focus later when the app did not open the row', async () => {
      const row = render({ options: { openSide: null } })
      row.trigger.focus()
      click(row.trigger)
      await tick()
      row.update({ openSide: 'end' })
      expect(row.offset()).toBe('-160px')
      expect(active()).toBe(row.trigger)
    })
  })

  describe('dismissal', () => {
    const escape = (target: Element, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
      })
      target.dispatchEvent(event)
      return event
    }

    it('closes on Escape inside, keeps the key from the list, and moves focus to the Trigger', () => {
      const onKeyDown = vi.fn()
      const list = document.createElement('div')
      list.addEventListener('keydown', onKeyDown)
      document.body.append(list)
      const row = render({ container: list })
      row.archive.focus()
      expect(escape(row.archive).defaultPrevented).toBe(true)
      expect(row.openSide()).toBe(null)
      expect(active()).toBe(row.trigger)
      expect(onKeyDown).not.toHaveBeenCalled()
      expect(escape(row.trigger).defaultPrevented).toBe(false)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })

    it('leaves Escape to a composition and to a popup opened from the row', () => {
      const row = render({ options: { defaultOpenSide: 'end' } })
      escape(row.link, { isComposing: true })
      expect(row.openSide()).toBe('end')
      row.archive.setAttribute('data-popup-open', '')
      escape(row.archive)
      expect(row.openSide()).toBe('end')
      row.archive.removeAttribute('data-popup-open')
      escape(row.archive)
      expect(row.openSide()).toBe(null)
    })

    it('closes on a press outside, so another row opens alone', () => {
      const onOpenSideChange = vi.fn()
      const first = render({ options: { onOpenSideChange, defaultOpenSide: 'end' } })
      const second = render()
      pointer(first.archive, 'pointerdown')
      expect(first.openSide()).toBe('end')
      swipe(second.link, -150)
      expect(reasons(onOpenSideChange)).toEqual([[null, 'outside-press']])
      expect(second.openSide()).toBe('end')
    })

    it('stays open for a press and focus in a popup opened from the row', () => {
      const row = render({ options: { defaultOpenSide: 'end' } })
      const popup = outside()
      row.archive.focus()
      row.archive.setAttribute('data-popup-open', '')
      pointer(popup, 'pointerdown')
      popup.focus()
      expect(row.openSide()).toBe('end')
      row.archive.removeAttribute('data-popup-open')
      pointer(popup, 'pointerdown')
      expect(row.openSide()).toBe(null)
    })

    it('closes when focus leaves the row, and leaves the focus where it went', () => {
      const onOpenSideChange = vi.fn()
      const row = render({ options: { onOpenSideChange } })
      const next = outside()
      row.archive.focus()
      row.remove.focus()
      expect(row.openSide()).toBe('end')
      next.focus()
      expect(active()).toBe(next)
      expect(reasons(onOpenSideChange)).toEqual([
        ['end', 'focus-in'],
        [null, 'focus-out'],
      ])
    })

    it('closes when another row opens for an action that gets focus', () => {
      const onOpenSideChange = vi.fn()
      const first = render({ options: { onOpenSideChange, defaultOpenSide: 'end' } })
      const second = render()
      second.archive.focus()
      expect(second.openSide()).toBe('end')
      expect(first.openSide()).toBe(null)
      expect(active()).toBe(second.archive)
      expect(reasons(onOpenSideChange)).toEqual([[null, 'focus-out']])
    })

    it('closes when another row opens through its actions', () => {
      const onOpenSideChange = vi.fn()
      const first = render({ options: { onOpenSideChange, defaultOpenSide: 'end' } })
      const second = render()
      second.instance.api.actions.open('start')
      expect(first.openSide()).toBe(null)
      expect(second.openSide()).toBe('start')
      expect(reasons(onOpenSideChange)).toEqual([[null, 'imperative-action']])
    })

    it('stays open when a row in a popup opened from it opens', () => {
      const first = render({ options: { defaultOpenSide: 'end' } })
      const second = render()
      first.archive.setAttribute('data-popup-open', '')
      second.instance.api.actions.open('end')
      expect(first.openSide()).toBe('end')
      expect(second.openSide()).toBe('end')
    })

    it('hands an open side the app holds for the list from one row to the next', () => {
      let open: string | null = 'first'
      const rows: Record<string, ReturnType<typeof render>> = {}
      const sync = () => {
        for (const [id, row] of Object.entries(rows)) {
          row.update({ openSide: open === id ? 'end' : null })
        }
      }
      const options = (id: string) => ({
        openSide: open === id ? 'end' : null,
        onOpenSideChange: (side: string | null) => {
          open = side && id
        },
      })
      rows.first = render({ options: options('first') })
      rows.second = render({ options: options('second') })
      rows.second.archive.focus()
      sync()
      expect(rows.first.openSide()).toBe(null)
      expect(rows.second.openSide()).toBe('end')
    })

    it('closes when focus moves to the Trigger of the covered side', () => {
      const row = render()
      row.pin!.focus()
      expect(row.openSide()).toBe('start')
      row.trigger.focus()
      expect(row.openSide()).toBe(null)
      expect(active()).toBe(row.trigger)
    })

    it('closes when focus moves to the Content, not to the Trigger', () => {
      const row = render()
      row.archive.focus()
      row.trigger.focus()
      expect(row.openSide()).toBe('end')
      row.link.focus()
      expect(row.openSide()).toBe(null)
      expect(active()).toBe(row.link)
    })
  })

  describe('focus of an action the app keeps covered', () => {
    const declined: { name: string; options: Record<string, unknown> }[] = [
      { name: 'keeps `openSide`', options: { openSide: null } },
      {
        name: 'cancels the change',
        options: {
          onOpenSideChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
      },
    ]

    it.each(declined)('goes on to the next control when the app $name', async ({ options }) => {
      const row = render({ options })
      const next = outside()
      row.trigger.focus()
      row.archive.focus()
      await tick()
      expect(row.openSide()).toBe(null)
      expect(active()).toBe(next)
      row.remove.focus()
      await tick()
      expect(active()).toBe(row.trigger)
    })

    it('goes to the Trigger when it came from no control', async () => {
      const row = render({ options: { openSide: null } })
      expect(active()).toBe(document.body)
      row.archive.focus()
      await tick()
      expect(active()).toBe(row.trigger)
    })

    it('stays when the app opens the row', async () => {
      const row = render({
        options: {
          openSide: null,
          onOpenSideChange: (openSide: string) => queueMicrotask(() => row.update({ openSide })),
        },
      })
      row.trigger.focus()
      row.archive.focus()
      await tick()
      expect(row.openSide()).toBe('end')
      expect(active()).toBe(row.archive)
    })
  })

  it('moves focus to the side that covers the focused action', () => {
    const row = render()
    row.archive.focus()
    row.instance.api.actions.open('start')
    expect(row.openSide()).toBe('start')
    expect(active()).toBe(row.pin)
  })

  describe('focus of a closed row', () => {
    const close = (row: ReturnType<typeof render>) => {
      row.archive.focus()
      row.instance.api.actions.close()
    }

    it('goes to the focusable row of a list without a Trigger', () => {
      const item = document.createElement('div')
      item.setAttribute('role', 'row')
      item.tabIndex = -1
      document.body.append(item)
      close(render({ container: item, trigger: null }))
      expect(active()).toBe(item)
    })

    it('goes to the Root without a Trigger and a focusable row', () => {
      const popup = document.createElement('div')
      popup.tabIndex = -1
      document.body.append(popup)
      const row = render({ container: popup, trigger: null })
      close(row)
      expect(active()).toBe(row.root)
      row.root.blur()
      expect(row.root.hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('disabled', () => {
    it('takes no swipe and disables the buttons', () => {
      const row = render({ options: { disabled: true } })
      swipe(row.link, -150)
      click(row.trigger)
      expect(row.openSide()).toBe(null)
      for (const button of [row.trigger, row.archive, row.pin!]) {
        expect(button.hasAttribute('disabled')).toBe(true)
        expect(button.dataset.disabled).toBe('')
      }
      expect(row.content.hasAttribute('style')).toBe(false)
      row.update({ disabled: false })
      swipe(row.link, -150)
      expect(row.openSide()).toBe('end')
    })
  })

  describe('options', () => {
    it('gives `actionsRef` the actions while mounted', () => {
      const actionsRef = { current: null as null | { open(side?: string): void; close(): void } }
      const onOpenSideChange = vi.fn()
      const row = render({ options: { actionsRef, onOpenSideChange } })
      actionsRef.current!.open()
      actionsRef.current!.open('start')
      actionsRef.current!.close()
      expect(reasons(onOpenSideChange)).toEqual([
        ['end', 'imperative-action'],
        ['start', 'imperative-action'],
        [null, 'imperative-action'],
      ])
      row.unmount()
      expect(actionsRef.current).toBe(null)
    })

    it('calls `onOpenSideChangeComplete` once the animations of the Content ended', async () => {
      const onOpenSideChangeComplete = vi.fn()
      const row = render({ options: { onOpenSideChangeComplete } })
      let finish = () => {}
      const finished = new Promise<void>((resolve) => (finish = resolve))
      row.content.getAnimations = () => [{ finished } as unknown as Animation]
      row.instance.api.actions.open('end')
      await new Promise((resolve) => requestAnimationFrame(resolve))
      await tick()
      expect(onOpenSideChangeComplete).not.toHaveBeenCalled()
      finish()
      await tick()
      expect(onOpenSideChangeComplete.mock.calls).toEqual([['end']])
    })
  })

  it('warns for an unnamed action and a second full swipe action', async () => {
    const row = render({ archive: { fullSwipe: true }, remove: { fullSwipe: true } })
    row.archive.textContent = ''
    await tick()
    const warned = vi.mocked(console.warn).mock.calls.flat().join('\n')
    expect(warned).toContain('no accessible name')
    expect(warned).toContain('more than one Action of a side')
  })

  it.each([
    { name: 'text no one can read', html: '<svg aria-hidden="true"><title>Bin</title></svg>' },
    { name: 'a label that is not there', html: '', labelledBy: 'missing' },
  ])('warns for an action named by $name', async ({ html, labelledBy }) => {
    const row = render()
    row.archive.innerHTML = html
    if (labelledBy) row.archive.setAttribute('aria-labelledby', labelledBy)
    await tick()
    expect(vi.mocked(console.warn).mock.calls.flat().join('\n')).toContain('no accessible name')
  })

  it.each([
    { name: 'a label', html: '<svg aria-hidden="true"></svg>', label: { 'aria-label': 'Delete' } },
    { name: 'another element', html: '', label: { 'aria-labelledby': 'more' } },
    { name: 'an image', html: '<span><img alt="Delete"></span>', label: {} },
    { name: 'the title of an image', html: '<svg><title>Delete</title></svg>', label: {} },
  ])('does not warn for an action named by $name', async ({ html, label }) => {
    const row = render()
    row.archive.innerHTML = html
    for (const [name, value] of Object.entries(label)) row.archive.setAttribute(name, value)
    await tick()
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('leaves no listener behind when it is unmounted while open', () => {
    const onOpenSideChange = vi.fn()
    const row = render({ options: { defaultOpenSide: 'end', onOpenSideChange } })
    row.unmount()
    pointer(document.body, 'pointerdown')
    expect(onOpenSideChange).not.toHaveBeenCalled()
  })
})
