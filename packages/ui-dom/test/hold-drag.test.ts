// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HOLD_DRAG_DISTANCE, HoldDrag } from '../src/hold-drag'

const HOLD = 250

describe('HoldDrag', () => {
  let surface: HTMLElement
  let log: string[]
  let drag: HoldDrag<{ name: string }>
  const create = (threshold: number) => {
    drag = new HoldDrag({
      holdDelay: () => HOLD,
      threshold,
      onStart: ({ name }) => log.push(`start ${name}`),
      onMove: ({ lastX }) => log.push(`move ${lastX}`),
      onEnd: () => log.push('end'),
      onRelease: ({ started, canceled }) => log.push(`release ${started} ${canceled}`),
      onCancel: () => log.push('cancel'),
      onEscape: () => log.push('escape'),
    })
  }
  const pointer = (type: string, clientX: number, init: PointerEventInit = {}) =>
    new PointerEvent(type, { pointerId: 1, clientX, clientY: 0, bubbles: true, ...init })
  const press = (pointerType: string, needsHold = true) =>
    drag.start(pointer('pointerdown', 0, { pointerType }), {
      capture: surface,
      needsHold,
      data: { name: 'a' },
    })
  const send = (type: string, clientX: number, init?: PointerEventInit) =>
    document.dispatchEvent(pointer(type, clientX, init))

  beforeEach(() => {
    vi.useFakeTimers()
    log = []
    surface = document.createElement('div')
    document.body.append(surface)
  })
  afterEach(() => {
    drag.end()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('drags a mouse at the press with no threshold, without a hold', () => {
    create(0)
    press('mouse')
    expect(log).toEqual(['start a', 'move 0'])
    send('pointermove', 5)
    send('pointerup', 5)
    expect(log).toEqual(['start a', 'move 0', 'move 5', 'end', 'release true false'])
  })

  it('drags a mouse once it moved the threshold', () => {
    create(4)
    press('mouse')
    send('pointermove', 3)
    expect(log).toEqual([])
    send('pointermove', 4)
    expect(log).toEqual(['start a', 'move 4'])
  })

  it('drags a touch when the hold is over', () => {
    create(0)
    press('touch')
    send('pointermove', HOLD_DRAG_DISTANCE)
    vi.advanceTimersByTime(HOLD - 1)
    expect(log).toEqual([])
    vi.advanceTimersByTime(1)
    expect(log).toEqual(['start a', `move ${HOLD_DRAG_DISTANCE}`])
  })

  it('gives a touch that moves before the hold is over to scrolling', () => {
    create(0)
    press('touch')
    send('pointermove', HOLD_DRAG_DISTANCE + 1)
    expect(log).toEqual(['end'])
    vi.advanceTimersByTime(HOLD)
    expect(log).toEqual(['end'])
  })

  it('drags a touch at once when it needs no hold', () => {
    create(0)
    press('touch', false)
    expect(log).toEqual(['start a', 'move 0'])
  })

  it('stops touch scrolling and the menu only while the touch is held', () => {
    create(0)
    const stop = drag.watchTouch(surface)
    const stopped = (type: string) =>
      !surface.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))
    press('touch')
    expect(stopped('touchmove')).toBe(false)
    expect(stopped('contextmenu')).toBe(false)
    vi.advanceTimersByTime(HOLD)
    expect(stopped('touchmove')).toBe(true)
    expect(stopped('contextmenu')).toBe(true)
    send('pointerup', 0)
    expect(stopped('touchmove')).toBe(false)
    stop()
  })

  it('ignores moves after Escape and tells the release', () => {
    create(0)
    press('mouse')
    const composing = new KeyboardEvent('keydown', {
      key: 'Escape',
      keyCode: 229,
      bubbles: true,
      cancelable: true,
    })
    expect(surface.dispatchEvent(composing)).toBe(true)
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    surface.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    send('pointermove', 9)
    send('pointerup', 9)
    expect(log).toEqual(['start a', 'move 0', 'escape', 'end', 'release true true'])
  })

  it('leaves Escape alone before the drag starts', () => {
    create(4)
    press('mouse')
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    surface.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(log).toEqual([])
  })

  it('drops a pending hold on lost capture', () => {
    create(0)
    press('touch')
    surface.dispatchEvent(pointer('lostpointercapture', 0))
    vi.advanceTimersByTime(HOLD)
    send('pointerup', 0)
    expect(log).toEqual(['end', 'cancel'])
  })

  it('cancels when the browser takes the pointer, and ignores other pointers', () => {
    create(0)
    press('mouse')
    send('pointerup', 3, { pointerId: 2 })
    send('pointercancel', 3, { pointerId: 2 })
    expect(log).toEqual(['start a', 'move 0'])
    send('pointercancel', 3)
    expect(log.slice(2)).toEqual(['end', 'cancel'])
  })
})
