// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRatingDisplayModel, getRatingModel } from '@hamur/ui-core'
import type { Props, RatingInput, RatingModel } from '@hamur/ui-core'
import {
  RatingController,
  checkRatingProps,
  getRatingClear,
  getRatingDisplayItem,
  getRatingDisplayRootProps,
  getRatingInputProps,
  getRatingPointerFraction,
  getRatingValueProps,
  ratingPrimitive,
} from '../src/rating'
import type { RatingControllerParams } from '../src/rating'

/**
 * The DOM glue of Rating without a framework: a small adapter holds the value and the preview,
 * rebuilds the model, and binds the returned props to real elements. The behavior tests cover the
 * same paths through every adapter.
 */

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function bind(element: HTMLElement, props: Props) {
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on') && typeof value === 'function') {
      const type = key.slice(2).toLowerCase()
      element.addEventListener(type, value as EventListener)
    } else if (key === 'style') {
      for (const [name, v] of Object.entries(value as Record<string, string>)) {
        element.style.setProperty(name, v)
      }
    } else if (key === 'tabIndex') {
      element.tabIndex = value as number
    } else if (value === undefined || value === false) {
      element.removeAttribute(key)
    } else {
      element.setAttribute(key, value === true ? 'true' : String(value))
    }
  }
}

type Options = Partial<RatingInput> &
  Partial<
    Pick<RatingControllerParams, 'orientation' | 'direction' | 'loopFocus' | 'previewOnHover'>
  > & {
    defaultValue?: number | null
    cancel?: boolean
    controlled?: boolean
  }

/** A minimal adapter: the state, the model, the controller, and one `span` per star. */
function setup(options: Options = {}) {
  let value: number | null | undefined = options.value ?? options.defaultValue ?? null
  let previewValue: number | null = null
  const onValueChange = vi.fn()
  const onPreviewValueChange = vi.fn()
  const input: RatingInput = {
    value,
    max: 5,
    step: 1,
    disabled: false,
    readOnly: false,
    required: false,
    allowClear: false,
    locale: 'en-US',
    ...options,
  }
  let model: RatingModel = getRatingModel({ ...input, value, previewValue })
  const root = document.createElement('div')
  document.body.append(root)
  const items: HTMLElement[] = []

  const params = (): RatingControllerParams => ({
    model,
    defaultValue: options.defaultValue,
    direction: options.direction ?? 'ltr',
    orientation: options.orientation ?? 'horizontal',
    loopFocus: options.loopFocus ?? false,
    previewOnHover: options.previewOnHover ?? true,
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
    setPreview(next, details) {
      previewValue = next
      onPreviewValueChange(next, details)
      render()
    },
  })
  const controller = new RatingController(params)

  function render() {
    model = getRatingModel({ ...input, value, previewValue })
    controller.sync()
    items.forEach((item, i) => {
      for (const attribute of ['aria-checked', 'aria-label', 'aria-disabled']) {
        item.removeAttribute(attribute)
      }
      const props = controller.getItemProps(i + 1, { named: false, nativeButton: false })
      for (const [key, v] of Object.entries(props)) {
        if (key.startsWith('on')) continue
        if (key === 'style') {
          item.style.setProperty(
            '--rating-item-fill',
            (v as Record<string, string>)['--rating-item-fill'],
          )
        } else if (key === 'tabIndex') {
          item.tabIndex = v as number
        } else if (v !== undefined) {
          item.setAttribute(key, String(v))
        }
      }
    })
  }

  for (let index = 1; index <= model.scale.max; index += 1) {
    const item = document.createElement('span')
    root.append(item)
    items.push(item)
    controller.setItemElement(index, item)
    bind(item, controller.getItemProps(index, { named: false, nativeButton: false }))
  }
  bind(
    root,
    controller.getRootProps({
      id: undefined,
      labelledBy: undefined,
      validateOnBlur: false,
      setFieldTouched: vi.fn(),
      setFieldFocused: vi.fn(),
      commitValidation: vi.fn(),
    }),
  )
  render()

  return {
    root,
    items,
    controller,
    onValueChange,
    onPreviewValueChange,
    get model() {
      return model
    },
  }
}

function keyDown(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
  return element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
}

function rect(element: HTMLElement, left = 100, width = 20) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    left,
    width,
    top: 0,
    height: 20,
    right: left + width,
    bottom: 20,
    x: left,
    y: 0,
    toJSON() {},
  } as DOMRect)
}

function pointer(type: string, element: HTMLElement, init: Record<string, unknown> = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init })
  Object.defineProperty(event, 'pointerType', { value: init.pointerType ?? 'mouse' })
  element.dispatchEvent(event)
}

function press(element: HTMLElement, clientX = 0, pointerType = 'mouse') {
  pointer('pointerdown', element, { clientX, pointerType, button: 0 })
  element.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, clientX, detail: 1, button: 0 }),
  )
}

describe('getRootProps', () => {
  it('renders a radiogroup with its orientation and flags', () => {
    const { root } = setup({ readOnly: true, required: true, disabled: true })
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(root.getAttribute('aria-readonly')).toBe('true')
    expect(root.getAttribute('aria-required')).toBe('true')
    expect(root.getAttribute('aria-disabled')).toBe('true')
  })

  it('leaves out the flags that are not set', () => {
    const { root } = setup({ orientation: 'vertical' })
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.hasAttribute('aria-readonly')).toBe(false)
    expect(root.hasAttribute('aria-disabled')).toBe(false)
  })
})

describe('getItemProps', () => {
  it('renders radios named by their value, the exact value on the checked star', () => {
    const { items } = setup({ value: 2.5, step: 0.5 })
    expect(items.map((item) => item.getAttribute('role'))).toEqual(Array(5).fill('radio'))
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ])
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
      '1 star',
      '2 stars',
      '2.5 stars',
      '4 stars',
      '5 stars',
    ])
    expect(items.map((item) => item.style.getPropertyValue('--rating-item-fill'))).toEqual([
      '100%',
      '100%',
      '50%',
      '0%',
      '0%',
    ])
  })

  it('puts the tab stop on the checked star, else the first star', () => {
    expect(setup({ value: 3 }).items.map((item) => item.tabIndex)).toEqual([-1, -1, 0, -1, -1])
    expect(setup().items.map((item) => item.tabIndex)).toEqual([0, -1, -1, -1, -1])
  })

  it('takes every star out of the tab order when disabled', () => {
    const { items } = setup({ value: 3, disabled: true })
    expect(items.map((item) => item.tabIndex)).toEqual([-1, -1, -1, -1, -1])
    expect(items[0].getAttribute('aria-disabled')).toBe('true')
  })

  it('leaves the name to the application and marks a native button', () => {
    const { controller } = setup()
    const props = controller.getItemProps(1, { named: true, nativeButton: true })
    expect(props['aria-label']).toBe(undefined)
    expect(props.type).toBe('button')
  })
})

describe('keys', () => {
  it('raises with Right Arrow and moves focus to the star of the value', () => {
    const { items, onValueChange } = setup({ value: 2 })
    items[1].focus()
    expect(keyDown(items[1], 'ArrowRight')).toBe(false)
    expect(onValueChange).toHaveBeenCalledWith(3, expect.objectContaining({ reason: 'keyboard' }))
    expect(document.activeElement).toBe(items[2])
    expect(items[2].getAttribute('aria-checked')).toBe('true')
  })

  it('keeps focus on star 3 from 2.5 to 3 with step 0.5', () => {
    const rating = setup({ value: 2.5, step: 0.5 })
    const { items } = rating
    items[2].focus()
    expect(items[2].getAttribute('aria-label')).toBe('2.5 stars')
    keyDown(items[2], 'ArrowRight')
    expect(rating.model.value).toBe(3)
    expect(document.activeElement).toBe(items[2])
    expect(items[2].getAttribute('aria-label')).toBe('3 stars')
  })

  it('mirrors Left and Right in RTL', () => {
    const { items, onValueChange } = setup({ value: 2, direction: 'rtl' })
    items[1].focus()
    keyDown(items[1], 'ArrowLeft')
    expect(onValueChange).toHaveBeenLastCalledWith(3, expect.anything())
  })

  it('fires nothing at the end without loopFocus, wraps with it', () => {
    const stop = setup({ value: 5 })
    stop.items[4].focus()
    keyDown(stop.items[4], 'ArrowRight')
    expect(stop.onValueChange).not.toHaveBeenCalled()
    document.body.innerHTML = ''

    const wrap = setup({ value: 5, loopFocus: true })
    wrap.items[4].focus()
    keyDown(wrap.items[4], 'ArrowRight')
    expect(wrap.onValueChange).toHaveBeenCalledWith(1, expect.anything())
    expect(document.activeElement).toBe(wrap.items[0])
  })

  it('checks the focused star with Space and clears it with allowClear', () => {
    const select = setup()
    select.items[3].focus()
    expect(keyDown(select.items[3], ' ')).toBe(false)
    expect(select.onValueChange).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ reason: 'keyboard' }),
    )
    document.body.innerHTML = ''

    const clear = setup({ value: 4, allowClear: true })
    keyDown(clear.items[3], ' ')
    expect(clear.onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'keyboard' }),
    )
  })

  it('prevents Enter and changes nothing', () => {
    const { items, onValueChange } = setup({ value: 2 })
    expect(keyDown(items[1], 'Enter')).toBe(false)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('ignores the click a native button fires for Space', () => {
    const { items, onValueChange } = setup({ value: 2, allowClear: true })
    keyDown(items[3], ' ')
    items[3].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('changes nothing when read-only, but still prevents the arrow default', () => {
    const { items, onValueChange } = setup({ value: 2, readOnly: true })
    items[1].focus()
    expect(keyDown(items[1], 'ArrowRight')).toBe(false)
    keyDown(items[1], ' ')
    keyDown(items[1], 'End')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(items[1])
  })

  it('changes nothing when disabled', () => {
    const { items, onValueChange } = setup({ value: 2, disabled: true })
    expect(keyDown(items[1], 'ArrowRight')).toBe(true)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('leaves keys with a modifier alone', () => {
    const { items, onValueChange } = setup({ value: 2 })
    expect(keyDown(items[1], 'ArrowRight', { ctrlKey: true })).toBe(true)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps focus when the change is canceled', () => {
    const { items, onValueChange } = setup({ value: 2, cancel: true })
    items[1].focus()
    keyDown(items[1], 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(items[1])
    expect(items[1].getAttribute('aria-checked')).toBe('true')
  })

  it('sets a digit and skips a disabled star with the arrows', () => {
    const { items, onValueChange } = setup({ value: 2, disabledItems: [3] })
    items[1].focus()
    keyDown(items[1], 'ArrowRight')
    expect(onValueChange).toHaveBeenLastCalledWith(4, expect.anything())
    expect(document.activeElement).toBe(items[3])
    keyDown(items[3], '1')
    expect(onValueChange).toHaveBeenLastCalledWith(1, expect.anything())
  })
})

describe('presses', () => {
  it('reads the position in the star: 25% of star 3 is 2.5, 75% is 3', () => {
    const { items, onValueChange } = setup({ step: 0.5 })
    rect(items[2])
    press(items[2], 105)
    expect(onValueChange).toHaveBeenLastCalledWith(
      2.5,
      expect.objectContaining({ reason: 'item-press' }),
    )
    press(items[2], 115)
    expect(onValueChange).toHaveBeenLastCalledWith(3, expect.anything())
  })

  it('mirrors the position in RTL', () => {
    const { items, onValueChange } = setup({ step: 0.5, direction: 'rtl' })
    rect(items[2])
    press(items[2], 115)
    expect(onValueChange).toHaveBeenLastCalledWith(2.5, expect.anything())
  })

  it('takes the whole star from a zero-size star', () => {
    const { items, onValueChange } = setup({ step: 0.5 })
    press(items[2], 105)
    expect(onValueChange).toHaveBeenLastCalledWith(3, expect.anything())
  })

  it('takes a touch press from its own position, not from the last hover', () => {
    const { items, onValueChange } = setup({ step: 0.5 })
    rect(items[2])
    pointer('pointermove', items[2], { clientX: 119, pointerType: 'mouse' })
    press(items[2], 105, 'touch')
    expect(onValueChange).toHaveBeenLastCalledWith(2.5, expect.anything())
  })

  it('clears with a press on the checked star only with allowClear', () => {
    const keep = setup({ value: 3 })
    press(keep.items[2])
    expect(keep.onValueChange).not.toHaveBeenCalled()
    document.body.innerHTML = ''

    const clear = setup({ value: 3, allowClear: true })
    press(clear.items[2])
    expect(clear.onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it('ignores presses when read-only, disabled, on a disabled star, and other buttons', () => {
    for (const options of [{ readOnly: true }, { disabled: true }, { disabledItems: [3] }]) {
      const { items, onValueChange } = setup(options)
      press(items[2])
      expect(onValueChange).not.toHaveBeenCalled()
      document.body.innerHTML = ''
    }
    const { items, onValueChange } = setup()
    items[2].dispatchEvent(new MouseEvent('click', { bubbles: true, button: 1, detail: 1 }))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('hover preview', () => {
  it('previews the value under a mouse or pen and ends when the pointer leaves', () => {
    const rating = setup({ value: 1, step: 0.5 })
    const { root, items, onPreviewValueChange } = rating
    rect(items[3])
    pointer('pointermove', items[3], { clientX: 105, pointerType: 'pen' })
    expect(onPreviewValueChange).toHaveBeenLastCalledWith(
      3.5,
      expect.objectContaining({ reason: 'pointer' }),
    )
    expect(items[3].style.getPropertyValue('--rating-item-fill')).toBe('50%')
    expect(items[0].getAttribute('aria-checked')).toBe('true')
    expect(rating.model.value).toBe(1)
    expect(rating.model.shownValue).toBe(3.5)
    pointer('pointerleave', root)
    expect(onPreviewValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'pointer' }),
    )
  })

  it('does not preview for touch, with previewOnHover off, or when read-only', () => {
    for (const [options, pointerType] of [
      [{}, 'touch'],
      [{ previewOnHover: false }, 'mouse'],
      [{ readOnly: true }, 'mouse'],
    ] as const) {
      const { items, onPreviewValueChange } = setup(options)
      pointer('pointermove', items[3], { pointerType })
      expect(onPreviewValueChange).not.toHaveBeenCalled()
      document.body.innerHTML = ''
    }
  })

  it('ends on a value change, on keyboard focus and when the page is hidden', () => {
    const change = setup()
    pointer('pointermove', change.items[3])
    press(change.items[3])
    expect(change.onPreviewValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'none' }),
    )
    document.body.innerHTML = ''

    const focus = setup()
    pointer('pointermove', focus.items[3])
    focus.items[0].focus()
    expect(focus.onPreviewValueChange).toHaveBeenLastCalledWith(null, expect.anything())
    document.body.innerHTML = ''

    const hidden = setup()
    pointer('pointermove', hidden.items[3])
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(hidden.onPreviewValueChange).toHaveBeenLastCalledWith(null, expect.anything())
    hidden.controller.dispose()
  })

  it('keeps the preview when a pointer press focuses the star', () => {
    const { items, onPreviewValueChange } = setup()
    pointer('pointermove', items[3])
    pointer('pointerdown', items[3], { button: 0 })
    items[3].focus()
    expect(onPreviewValueChange).toHaveBeenCalledTimes(1)
  })
})

describe('getRatingPointerFraction', () => {
  it('measures from the inline-start edge and returns NaN for a zero-size element', () => {
    const element = document.createElement('span')
    expect(getRatingPointerFraction(element, 10, 'ltr')).toBeNaN()
    rect(element, 0, 40)
    expect(getRatingPointerFraction(element, 10, 'ltr')).toBe(0.25)
    expect(getRatingPointerFraction(element, 10, 'rtl')).toBe(0.75)
  })
})

const clearModel = (input: Partial<RatingInput> = {}) =>
  getRatingModel({
    value: 3,
    max: 5,
    step: 1,
    disabled: false,
    readOnly: false,
    required: false,
    allowClear: false,
    ...input,
  })

describe('getRatingClear', () => {
  it('clears with reason clear-press', () => {
    const commit = vi.fn()
    const clear = getRatingClear({ model: clearModel(), named: false, commit })
    expect(clear.disabled).toBe(false)
    expect(clear.props['aria-label']).toBe('Clear rating')
    clear.props.onClick(new MouseEvent('click'))
    expect(commit).toHaveBeenCalledWith(null, expect.objectContaining({ reason: 'clear-press' }))
  })

  it('is disabled with no rating, when disabled and when read-only', () => {
    for (const input of [{ value: null }, { disabled: true }, { readOnly: true }]) {
      const commit = vi.fn()
      const clear = getRatingClear({ model: clearModel(input), named: true, commit })
      expect(clear.disabled).toBe(true)
      expect(clear.props['aria-label']).toBe(undefined)
      clear.props.onClick(new MouseEvent('click'))
      expect(commit).not.toHaveBeenCalled()
    }
  })
})

describe('getRatingInputProps', () => {
  it('submits the value as text, empty for no rating, and hands focus to the tab stop', () => {
    const { model, items, controller } = setup({ value: 2.5, step: 0.5 })
    const commit = vi.fn()
    const props = getRatingInputProps({
      model,
      name: 'rating',
      form: undefined,
      getTabStopElement: () => controller.getTabStopElement(),
      commit,
    })
    expect(props).toMatchObject({ value: '2.5', name: 'rating', tabIndex: -1, 'aria-hidden': true })
    props.onFocus()
    expect(document.activeElement).toBe(items[2])

    const empty = getRatingInputProps({
      model: getRatingModel({ ...model, value: null, max: 5, step: 1 }),
      name: undefined,
      form: undefined,
      getTabStopElement: () => null,
      commit,
    })
    expect(empty.value).toBe('')
  })

  it('sets an autofilled number with reason none', () => {
    const { model } = setup({ value: 1 })
    const commit = vi.fn()
    const props = getRatingInputProps({
      model,
      name: 'rating',
      form: undefined,
      getTabStopElement: () => null,
      commit,
    })
    const input = document.createElement('input')
    input.value = '3.6'
    props.onChange({ target: input, defaultPrevented: false })
    expect(commit).toHaveBeenCalledWith(4, expect.objectContaining({ reason: 'none' }))
  })
})

describe('form reset', () => {
  it('restores defaultValue when the form resets, until disposed', async () => {
    const rating = setup({ defaultValue: 2 })
    const { controller, items, onValueChange } = rating
    const form = document.createElement('form')
    const input = document.createElement('input')
    form.append(input)
    document.body.append(form)
    controller.syncInput(input)
    press(items[4])
    expect(rating.model.value).toBe(5)
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onValueChange).toHaveBeenLastCalledWith(2, expect.objectContaining({ reason: 'none' }))
    expect(rating.model.value).toBe(2)
    controller.dispose()
    press(items[4])
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onValueChange).toHaveBeenCalledTimes(3)
  })
})

describe('RatingDisplay', () => {
  it('is an image named by the value, with a fill per star', () => {
    const model = getRatingDisplayModel({ value: 4.3, max: 5, locale: 'en-US' })
    expect(getRatingDisplayRootProps({ model, named: false })).toEqual({
      role: 'img',
      'aria-label': 'Rated 4.3 out of 5',
    })
    expect(getRatingDisplayRootProps({ model, named: true })['aria-label']).toBe(undefined)
    const item = getRatingDisplayItem(model, 5)
    expect(item.fill).toBe('partial')
    expect(item.props.style).toEqual({ '--rating-item-fill': '30%' })
    expect(getRatingDisplayItem(model, 4).fill).toBe('full')
  })
})

describe('getRatingValueProps', () => {
  it('hides Value from assistive technology', () => {
    expect(getRatingValueProps()).toEqual({ 'aria-hidden': true })
  })
})

describe('warnings', () => {
  it('warns once about an invalid step and a value shown rounded', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const base = {
      max: 5,
      disabled: false,
      readOnly: false,
      required: false,
      allowClear: false,
    }
    checkRatingProps(getRatingModel({ ...base, value: 3, step: 0.3 }))
    checkRatingProps(getRatingModel({ ...base, value: 3.7, step: 1 }))
    checkRatingProps(getRatingModel({ ...base, value: 3, step: 1 }))
    expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringContaining('`step` must be 1 / n'),
      expect.stringContaining('`value` is off the grid'),
    ])
  })

  it('warns about a missing name after a tick, not when a name arrives', () => {
    vi.useFakeTimers()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { controller } = setup()
    controller.checkName(undefined)
    controller.checkName('label-id')
    vi.runAllTimers()
    expect(warn).not.toHaveBeenCalled()
    controller.checkName(undefined)
    vi.runAllTimers()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no accessible name'))
    vi.useRealTimers()
  })
})

const primitiveState = (name: string | undefined) => ({
  value: 3,
  previewValue: null,
  disabledItems: [],
  field: { name, disabled: false },
  runtime: {},
})

describe('ratingPrimitive', () => {
  const options = {
    max: 5,
    step: 1,
    disabled: false,
    readOnly: false,
    required: false,
    allowClear: false,
  }
  const style = (slot: 'input' | 'item', name?: string, props: object = {}) => {
    const attr = ratingPrimitive.slots[slot].attrs.style as unknown as (
      ...args: unknown[]
    ) => string
    return attr(primitiveState(name), options, props)
  }

  it.each([
    { name: 'named', field: 'rating' },
    { name: 'unnamed', field: undefined },
  ])('writes kebab-case properties in the $name hidden input style', ({ field }) => {
    const text = style('input', field)
    expect(text).toMatch(/(^|;)\s*clip-path:\s*inset\(50%\)/)
    expect(text).toMatch(/(^|;)\s*white-space:\s*nowrap/)
    expect(text).not.toMatch(/clippath|whitespace/i)
  })

  it('writes the fill custom property of a star', () => {
    expect(style('item', undefined, { value: 2 })).toMatch(/--rating-item-fill:\s*100%/)
  })
})
