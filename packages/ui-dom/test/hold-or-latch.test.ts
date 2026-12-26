// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HoldOrLatchController } from '../src/hold-or-latch'

describe('HoldOrLatchController', () => {
  let button: HTMLButtonElement
  let other: HTMLButtonElement
  let controller: HoldOrLatchController
  let params: {
    enabled: boolean
    canStart: boolean
    active: boolean
    onStart: ReturnType<typeof vi.fn>
    onEnd: ReturnType<typeof vi.fn>
    onMove: ReturnType<typeof vi.fn>
  }
  beforeEach(() => {
    vi.useFakeTimers()
    button = document.body.appendChild(document.createElement('button'))
    other = document.body.appendChild(document.createElement('button'))
    params = {
      enabled: true,
      canStart: true,
      active: true,
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onMove: vi.fn(),
    }
    const interruptions = {
      pointercancel: 'abort',
      lostpointercapture: 'stop',
      blur: 'latch',
      escape: 'stop',
    } as const
    controller = new HoldOrLatchController(() => ({ ...params, interruptions }) as never)
    button.addEventListener('pointerdown', (event) => controller.pointerDown(event, button))
    button.addEventListener('keydown', (event) => controller.keyDown(event, button))
  })
  afterEach(() => {
    controller.dispose()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) =>
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, ...init }),
    )
  const key = (type: string, name: string, init: KeyboardEventInit = {}, target = button) =>
    target.dispatchEvent(
      new KeyboardEvent(type, { bubbles: true, cancelable: true, key: name, ...init }),
    )
  const click = (detail: number) => controller.click(new MouseEvent('click', { detail }))

  it('starts on the press and stops on a release after the delay', () => {
    pointer('pointerdown', button)
    expect(params.onStart).toHaveBeenCalledTimes(1)
    expect(controller.isHeld()).toBe(true)
    vi.advanceTimersByTime(500)
    pointer('pointerup', document)
    expect(params.onEnd.mock.calls.map((call) => call.slice(0, 2))).toEqual([['stop', 'release']])
    expect(controller.isHeld()).toBe(false)
    pointer('pointerup', document)
    expect(params.onEnd).toHaveBeenCalledTimes(1)
  })

  it('latches on a sooner release and swallows only its own click', () => {
    pointer('pointerdown', button)
    vi.advanceTimersByTime(499)
    pointer('pointerup', document)
    expect(params.onEnd.mock.calls[0]!.slice(0, 2)).toEqual(['latch', 'release'])
    expect(click(1)).toBe(false)
    expect(click(1)).toBe(true)
  })

  it('lets a click with no press behind it toggle, even after a press', () => {
    expect(click(0)).toBe(true)
    pointer('pointerdown', button)
    pointer('pointerup', document)
    expect(click(0)).toBe(true)
  })

  it('leaves a press that cannot start to its click', () => {
    params.canStart = false
    pointer('pointerdown', button)
    expect(params.onStart).not.toHaveBeenCalled()
    expect(click(1)).toBe(true)
    expect(key('keydown', 'Enter')).toBe(true)
  })

  it('ignores another button, another pointer and a disabled hold', () => {
    pointer('pointerdown', button, { button: 2 })
    expect(params.onStart).not.toHaveBeenCalled()
    pointer('pointerdown', button)
    pointer('pointerup', document, { pointerId: 2 })
    pointer('pointermove', document, { pointerId: 2 })
    expect(controller.isHeld()).toBe(true)
    expect(params.onMove).not.toHaveBeenCalled()
    controller.drop()
    params.enabled = false
    pointer('pointerdown', button)
    expect(params.onStart).toHaveBeenCalledTimes(1)
  })

  it('gives the movement since the press', () => {
    pointer('pointerdown', button, { clientX: 100, clientY: 50 })
    pointer('pointermove', document, { clientX: 70, clientY: 60 })
    expect(params.onMove.mock.calls[0]!.slice(0, 2)).toEqual([-30, 10])
  })

  it('does what the component says for an interruption', () => {
    pointer('pointerdown', button)
    pointer('pointercancel', document)
    pointer('pointerdown', button)
    pointer('lostpointercapture', button)
    pointer('pointerdown', button)
    window.dispatchEvent(new Event('blur'))
    pointer('pointerdown', button)
    expect(controller.end('escape')).toBe(true)
    expect(controller.end('escape')).toBe(false)
    expect(params.onEnd.mock.calls.map((call) => call.slice(0, 2))).toEqual([
      ['abort', 'pointercancel'],
      ['stop', 'lostpointercapture'],
      ['latch', 'blur'],
      ['stop', 'escape'],
    ])
  })

  it('holds with a key, ignores its repeats and keeps its release from clicking', () => {
    expect(key('keydown', ' ')).toBe(false)
    expect(key('keydown', ' ', { repeat: true })).toBe(false)
    expect(params.onStart).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(600)
    key('keyup', 'a')
    expect(controller.isHeld()).toBe(true)
    expect(key('keyup', ' ', {}, other)).toBe(false)
    expect(params.onEnd.mock.calls[0]!.slice(0, 2)).toEqual(['stop', 'release'])
    expect(key('keyup', ' ', {}, other)).toBe(true)
  })

  it('leaves the next key alone once the window lost the one that was down', () => {
    button.focus()
    key('keydown', ' ')
    button.blur()
    window.dispatchEvent(new Event('blur'))
    expect(params.onEnd).toHaveBeenCalledTimes(1)
    expect(key('keydown', ' ', {}, other)).toBe(true)
    expect(key('keyup', ' ', {}, other)).toBe(true)
  })

  it('ends a key hold when focus leaves the button, and a composing key starts none', () => {
    key('keydown', 'Enter', { keyCode: 229 })
    key('keydown', 'Enter', { isComposing: true })
    expect(params.onStart).not.toHaveBeenCalled()
    button.focus()
    key('keydown', 'Enter')
    other.focus()
    expect(params.onEnd.mock.calls[0]!.slice(0, 2)).toEqual(['latch', 'blur'])
  })

  it('keeps the context menu closed only while held', () => {
    expect(pointer('contextmenu', button)).toBe(true)
    pointer('pointerdown', button)
    expect(pointer('contextmenu', button)).toBe(false)
    controller.dispose()
    expect(pointer('contextmenu', button)).toBe(true)
    pointer('pointerup', document)
    expect(params.onEnd).not.toHaveBeenCalled()
  })
})
