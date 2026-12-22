// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getColorChannelState,
  getColorPickerModel,
  parseColor,
  toWorkingColor,
} from '@hamur/ui-core'
import type { ColorPickerModel, Props, WorkingColor } from '@hamur/ui-core'
import {
  ColorEyeDropperController,
  ColorPickerInputController,
  ColorPointerController,
  ColorSwatchPickerController,
  FormResetListener,
  getColorPickerInitialFocus,
  getColorRangeInputProps,
} from '../src/colorPicker'
import type { ColorPickerActions, ColorPointerParams } from '../src/colorPicker'

/**
 * The DOM glue of ColorPicker and ColorSwatchPicker without a framework: the controllers get
 * their params from plain objects and their props are bound to real elements. The behavior tests
 * cover the same paths through every adapter.
 */

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  delete (window as any).EyeDropper
})

function bind(element: HTMLElement, props: Props) {
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value as EventListener)
    }
  }
}

function model(
  value: string | null,
  overrides: Partial<Parameters<typeof getColorPickerModel>[0]> = {},
) {
  return getColorPickerModel({
    value,
    format: 'hex',
    colorSpace: 'hsv',
    gamut: 'srgb',
    disabled: false,
    readOnly: false,
    required: false,
    ...overrides,
  })
}

function createActions() {
  const changes: { color: WorkingColor | null; reason: string }[] = []
  const commits: string[] = []
  const actions: ColorPickerActions = {
    setColor: vi.fn((color, details) => {
      changes.push({ color, reason: details.reason })
      return true
    }),
    commit: vi.fn((reason) => {
      commits.push(reason)
    }),
  }
  return { actions, changes, commits }
}

function pointer(type: string, init: { clientX: number; clientY: number; buttons?: number }) {
  const event = new MouseEvent(type, { bubbles: true, ...init })
  Object.defineProperty(event, 'pointerId', { value: 1 })
  return event as unknown as PointerEvent
}

function setupPointer(overrides: Partial<ColorPointerParams> = {}) {
  const surface = document.createElement('div')
  const thumb = document.createElement('div')
  surface.append(thumb)
  document.body.append(surface)
  vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 100 }),
  )
  vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 40, y: 40, width: 20, height: 20 }),
  )
  const calls: { x: number; y: number; reason: string }[] = []
  const commit = vi.fn()
  const focus = vi.fn()
  const setDragging = vi.fn()
  const params: ColorPointerParams = {
    surface,
    thumb,
    disabled: false,
    readOnly: false,
    setValueAt: (finger, _rect, reason) => {
      calls.push({ ...finger, reason })
      return true
    },
    commit,
    setDragging,
    focus,
    ...overrides,
  }
  const controller = new ColorPointerController(() => params)
  const cleanup = controller.mount()
  function press(target: Element, x: number, y: number, pointerType = 'mouse') {
    const nativeEvent = pointer('pointerdown', { clientX: x, clientY: y })
    Object.defineProperty(nativeEvent, 'target', { value: target })
    const preventDefault = vi.fn()
    controller.pointerDown({
      defaultPrevented: false,
      button: 0,
      clientX: x,
      clientY: y,
      pointerType,
      nativeEvent,
      preventDefault,
    })
    return preventDefault
  }
  return { surface, thumb, calls, commit, focus, setDragging, press, cleanup, params }
}

describe('ColorPointerController', () => {
  it('sets the value under a press on the surface, focuses at once and keeps the default from moving focus', () => {
    const { surface, calls, focus, press } = setupPointer()
    const preventDefault = press(surface, 10, 20)
    expect(calls).toEqual([{ x: 10, y: 20, reason: 'track-press' }])
    expect(focus).toHaveBeenCalledTimes(1)
    expect(preventDefault).toHaveBeenCalledTimes(1)
  })

  it('drags with the offset of a press on the thumb and commits once on release', () => {
    const { thumb, calls, commit, setDragging, press } = setupPointer()
    press(thumb, 55, 45)
    expect(calls).toEqual([])
    expect(setDragging).toHaveBeenLastCalledWith(true)

    document.dispatchEvent(pointer('pointermove', { clientX: 75, clientY: 65, buttons: 1 }))
    expect(calls).toEqual([{ x: 70, y: 70, reason: 'drag' }])

    document.dispatchEvent(pointer('pointerup', { clientX: 75, clientY: 65 }))
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe('drag')
    expect(setDragging).toHaveBeenLastCalledWith(false)

    document.dispatchEvent(pointer('pointermove', { clientX: 90, clientY: 90, buttons: 1 }))
    expect(calls).toHaveLength(1)
  })

  it('does not commit a session in which no change was kept', () => {
    const { surface, commit, press } = setupPointer({ setValueAt: () => false })
    press(surface, 10, 10)
    document.dispatchEvent(pointer('pointerup', { clientX: 10, clientY: 10 }))
    expect(commit).not.toHaveBeenCalled()
  })

  it.each([{ name: 'disabled' }, { name: 'readOnly' }])(
    'ignores presses while $name',
    ({ name }) => {
      const { surface, calls, focus, press } = setupPointer({ [name]: true })
      press(surface, 10, 10)
      expect(calls).toEqual([])
      expect(focus).not.toHaveBeenCalled()
    },
  )

  it('keeps a touch drag through the pointercancel the browser sends once it pans', () => {
    const { surface, calls, commit, press } = setupPointer()
    press(surface, 10, 10, 'touch')
    const touch = { identifier: 3, clientX: 10, clientY: 10, target: surface }
    const start = new Event('touchstart', { bubbles: true })
    Object.defineProperty(start, 'changedTouches', { value: [touch] })
    surface.dispatchEvent(start)
    expect(calls).toEqual([{ x: 10, y: 10, reason: 'track-press' }])

    document.dispatchEvent(pointer('pointercancel', { clientX: 10, clientY: 10 }))
    const move = new Event('touchmove')
    Object.defineProperty(move, 'changedTouches', { value: [{ ...touch, clientX: 30 }] })
    document.dispatchEvent(move)
    expect(calls.at(-1)).toEqual({ x: 30, y: 10, reason: 'drag' })
    expect(commit).not.toHaveBeenCalled()

    const end = new Event('touchend')
    Object.defineProperty(end, 'changedTouches', { value: [touch] })
    document.dispatchEvent(end)
    expect(commit).toHaveBeenCalledTimes(1)
  })
})

describe('getColorRangeInputProps', () => {
  it('rounds aria-valuenow to the step and names the input by the Field label and itself', () => {
    const m = model('#336699')
    const state = getColorChannelState(m, 'saturation')
    const props = getColorRangeInputProps({
      model: m,
      state,
      orientation: 'horizontal',
      id: 'b',
      label: undefined,
      labelledBy: 'field-label',
      valueText: 'x',
    })
    expect(state.value).not.toBe(Math.round(state.value))
    expect(props['aria-valuenow']).toBe(Math.round(state.value))
    expect(props['aria-labelledby']).toBe('field-label b')
    expect(props['aria-label']).toBe(m.labels.saturation)
  })
})

function setupInput(value: string | null = '#336699') {
  let current: ColorPickerModel = model(value)
  const { actions, changes, commits } = createActions()
  const onTextChange = vi.fn()
  const controller = new ColorPickerInputController(() => ({
    model: current,
    format: undefined,
    actions,
    onTextChange,
  }))
  const input = document.createElement('input')
  document.body.append(input)
  bind(input, controller.getProps({ named: false }))
  input.value = controller.getText()
  function type(text: string) {
    input.value = text
    input.dispatchEvent(new Event('change'))
  }
  function key(name: string) {
    const event = new KeyboardEvent('keydown', { key: name, cancelable: true, bubbles: true })
    input.dispatchEvent(event)
    return event
  }
  return {
    controller,
    input,
    type,
    key,
    changes,
    commits,
    setModel: (m: ColorPickerModel) => {
      current = m
    },
  }
}

describe('ColorPickerInputController', () => {
  it('commits edited text on Enter with reason keyboard', () => {
    const { controller, type, key, changes, commits } = setupInput()
    type('#ff0000')
    expect(controller.getText()).toBe('#ff0000')
    key('Enter')
    expect(changes.map((c) => c.reason)).toEqual(['keyboard'])
    expect(commits).toEqual(['keyboard'])
    expect(controller.getText()).toBe('#336699')
  })

  it('restores edited text on Escape and stops it there', () => {
    const { controller, type, key, changes } = setupInput()
    type('#ff')
    const event = key('Escape')
    expect(event.defaultPrevented).toBe(true)
    expect(controller.getText()).toBe('#336699')
    expect(changes).toEqual([])
  })

  it('lets Escape through when the text is not edited', () => {
    const { key } = setupInput()
    expect(key('Escape').defaultPrevented).toBe(false)
  })

  it('marks text that does not parse invalid and restores it on blur without a change', () => {
    const { controller, type, input, changes } = setupInput()
    type('not a color')
    expect(controller.isInvalid()).toBe(true)
    input.dispatchEvent(new FocusEvent('blur'))
    expect(changes).toEqual([])
    expect(controller.getText()).toBe('#336699')
  })

  it('clears with reason input-clear on blur of empty text', () => {
    const { type, input, changes, commits } = setupInput()
    type('')
    input.dispatchEvent(new FocusEvent('blur'))
    expect(changes).toEqual([{ color: null, reason: 'input-clear' }])
    expect(commits).toEqual(['input-clear'])
  })

  it('keeps edited text when the value changes from another part', () => {
    const { controller, type, setModel } = setupInput()
    type('#ff')
    setModel(model('#000000'))
    expect(controller.getText()).toBe('#ff')
  })

  it('commits a paste that forms a color with reason input-paste', () => {
    const { input, changes } = setupInput()
    input.setSelectionRange(0, input.value.length)
    const paste = new Event('paste', { cancelable: true }) as ClipboardEvent
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '#00ff00' } })
    input.dispatchEvent(paste)
    expect(paste.defaultPrevented).toBe(true)
    expect(changes.map((c) => c.reason)).toEqual(['input-paste'])
  })
})

function setupEyeDropper(current = model('#33669980')) {
  const { actions, changes, commits } = createActions()
  const setActive = vi.fn()
  const element = document.createElement('button')
  document.body.append(element)
  const controller = new ColorEyeDropperController(() => ({
    element,
    model: current,
    actions,
    setActive,
  }))
  return { controller, changes, commits, setActive }
}

function installEyeDropper() {
  let resolve!: (value: { sRGBHex: string }) => void
  let signal: AbortSignal | undefined
  ;(window as any).EyeDropper = class {
    open(options: { signal?: AbortSignal }) {
      signal = options.signal
      return new Promise<{ sRGBHex: string }>((res, reject) => {
        resolve = res
        options.signal?.addEventListener('abort', () => reject(new Error('AbortError')))
      })
    }
  }
  return { resolve: (hex: string) => resolve({ sRGBHex: hex }), getSignal: () => signal }
}

describe('ColorEyeDropperController', () => {
  it('replaces the color with the picked one and keeps its alpha', async () => {
    const dropper = installEyeDropper()
    const { controller, changes, commits, setActive } = setupEyeDropper()
    controller.open()
    expect(setActive).toHaveBeenLastCalledWith(true)
    dropper.resolve('#ff0000')
    await Promise.resolve()
    await Promise.resolve()
    expect(changes).toHaveLength(1)
    expect(changes[0].reason).toBe('eye-dropper')
    expect(changes[0].color?.alpha).toBeCloseTo(0.5, 2)
    expect(changes[0].color).toEqual(
      toWorkingColor({ ...parseColor('#ff0000')!, alpha: changes[0].color!.alpha }, 'hsv'),
    )
    expect(commits).toEqual(['eye-dropper'])
    expect(setActive).toHaveBeenLastCalledWith(false)
  })

  it('changes nothing when aborted', async () => {
    const dropper = installEyeDropper()
    const { controller, changes, setActive } = setupEyeDropper()
    controller.open()
    controller.abort()
    expect(dropper.getSignal()?.aborted).toBe(true)
    expect(setActive).toHaveBeenLastCalledWith(false)
    dropper.resolve('#ff0000')
    await Promise.resolve()
    await Promise.resolve()
    expect(changes).toEqual([])
  })

  it('does nothing without the EyeDropper API or while read only', () => {
    const { controller, setActive } = setupEyeDropper()
    controller.open()
    expect(setActive).not.toHaveBeenCalled()

    installEyeDropper()
    const readOnly = setupEyeDropper(model('#336699', { readOnly: true }))
    readOnly.controller.open()
    expect(readOnly.setActive).not.toHaveBeenCalled()
  })
})

describe('getColorPickerInitialFocus', () => {
  it('returns the first enabled candidate inside the popup', () => {
    const popup = document.createElement('div')
    const outside = document.createElement('input')
    const disabled = document.createElement('input')
    disabled.disabled = true
    const input = document.createElement('input')
    popup.append(disabled, input)
    document.body.append(popup, outside)
    expect(getColorPickerInitialFocus(popup, [outside, disabled, input])).toBe(input)
    expect(getColorPickerInitialFocus(popup, [outside, null])).toBe(null)
  })
})

describe('FormResetListener', () => {
  it('calls back on the reset of the input form and stops after dispose', async () => {
    const form = document.createElement('form')
    const input = document.createElement('input')
    form.append(input)
    document.body.append(form)
    const onReset = vi.fn()
    const listener = new FormResetListener(onReset)
    listener.sync(input)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onReset).toHaveBeenCalledTimes(1)
    listener.dispose()
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})

function pressKey(element: HTMLElement, name: string) {
  const event = new KeyboardEvent('keydown', { key: name, cancelable: true, bubbles: true })
  element.dispatchEvent(event)
  return event
}

const COLORS = ['#ff0000', '#00ff00', '#0000ff']

function setupSwatches(
  options: { readOnly?: boolean; loopFocus?: boolean; value?: string | null } = {},
) {
  let value = options.value ?? COLORS[0]
  const select = vi.fn((next: string) => {
    value = next
    return true
  })
  const controller = new ColorSwatchPickerController(() => ({
    value,
    disabled: false,
    readOnly: options.readOnly ?? false,
    loopFocus: options.loopFocus ?? true,
    rtl: false,
    format: undefined,
    select,
    onItemsChange: () => {},
  }))
  const items = COLORS.map((color) => {
    const element = document.createElement('div')
    document.body.append(element)
    controller.registerItem(element, color, false)
    bind(
      element,
      controller.getItemProps({
        value: color,
        disabled: false,
        tabStop: false,
        label: color,
        named: false,
        css: color,
      }),
    )
    element.tabIndex = -1
    return element
  })
  return { controller, items, select, key: pressKey }
}

describe('ColorSwatchPickerController', () => {
  it('moves focus and checks on arrow keys, wrapping with loopFocus', () => {
    const { items, select, key } = setupSwatches()
    items[0].focus()
    key(items[0], 'ArrowRight')
    expect(document.activeElement).toBe(items[1])
    expect(select).toHaveBeenLastCalledWith(COLORS[1], 'keyboard', expect.any(KeyboardEvent))
    key(items[0], 'ArrowLeft')
    expect(document.activeElement).toBe(items[2])
  })

  it('keeps the edge without loopFocus', () => {
    const { items, select, key } = setupSwatches({ loopFocus: false })
    items[2].focus()
    key(items[2], 'ArrowRight')
    expect(document.activeElement).toBe(items[2])
    expect(select).not.toHaveBeenCalled()
  })

  it('checks on Space and does nothing on Enter', () => {
    const { items, select, key } = setupSwatches()
    key(items[1], 'Enter')
    expect(select).not.toHaveBeenCalled()
    key(items[1], ' ')
    expect(select).toHaveBeenCalledWith(COLORS[1], 'keyboard', expect.any(KeyboardEvent))
  })

  it('checks nothing on a press while read only', () => {
    const { items, select } = setupSwatches({ readOnly: true })
    items[1].click()
    expect(select).not.toHaveBeenCalled()
  })

  it('gives the tab stop to the checked item, compared by parsed color', () => {
    const { controller, items } = setupSwatches({ value: 'rgb(0 0 255)' })
    expect(controller.getTabStopElement()).toBe(items[2])
  })
})
