// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { platform } from '@hamur/ui-utils/platform'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { CurrencyInputController, warnCurrencyInputInputProps } from '../src/currency-input'
import type { CurrencyInputControllerParams } from '../src/currency-input'

// The platform is a module namespace, which a browser lets nobody spy on.
const isJSDOM = /jsdom/.test(navigator.userAgent)

let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.useFakeTimers()
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  document.body.innerHTML = ''
  warnSpy.mockRestore()
  vi.useRealTimers()
  vi.restoreAllMocks()
  resetWarnings()
})

function warned(text: string) {
  return warnSpy.mock.calls.some((call) => String(call[0]).includes(text))
}

function baseParams(
  overrides: Partial<CurrencyInputControllerParams> = {},
): CurrencyInputControllerParams {
  return {
    value: null,
    defaultValue: null,
    currency: 'USD',
    locale: 'en-US',
    format: undefined,
    currencyPlacement: 'inline',
    min: undefined,
    max: undefined,
    formatOnBlur: false,
    fixedDecimalEntry: false,
    disabled: false,
    readOnly: false,
    controlled: false,
    hasValueChangeHandler: true,
    request: vi.fn(),
    onCommit: vi.fn(),
    onInvalid: vi.fn(),
    setFocused: vi.fn(),
    ...overrides,
  }
}

function setup(overrides: Partial<CurrencyInputControllerParams> = {}, focus = true) {
  const state = {
    value: overrides.value ?? null,
    ignore: false,
    extra: {} as Partial<CurrencyInputControllerParams>,
  }
  const request = vi.fn((value: string | null, details: any) => {
    if (!details.isCanceled && !state.ignore) {
      state.value = value
    }
  })
  const callbacks = { onCommit: vi.fn(), onInvalid: vi.fn(), setFocused: vi.fn() }
  let params: CurrencyInputControllerParams
  const build = () => {
    params = baseParams({
      ...callbacks,
      ...overrides,
      ...state.extra,
      request,
      value: state.value,
    })
  }
  build()
  const controller = new CurrencyInputController(() => params)
  const form = document.createElement('form')
  const input = document.createElement('input')
  input.value = controller.model().text
  const hidden = document.createElement('input')
  const outside = document.createElement('button')
  form.append(input, hidden, outside)
  document.body.append(form)
  controller.registerInput(input)
  controller.registerHidden(hidden)
  controller.connect()
  const render = () => {
    build()
    hidden.value = controller.model().formValue
    controller.flush()
  }
  render()
  if (focus) {
    input.focus()
    render()
  }
  const beforeInput = (inputType: string, data: string | null = null, cancelable = true) => {
    const event = new InputEvent('beforeinput', { inputType, data, cancelable, bubbles: true })
    const prevented = !input.dispatchEvent(event)
    render()
    return prevented
  }
  const typeText = (text: string) => {
    for (const char of Array.from(text)) {
      beforeInput('insertText', char)
    }
  }
  const nativeInput = (text: string, inputType?: string) => {
    input.value = text
    input.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }))
    render()
  }
  const key = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    const prevented = !input.dispatchEvent(event)
    render()
    return prevented
  }
  const blur = () => {
    outside.focus()
    render()
  }
  const set = (extra: Partial<CurrencyInputControllerParams>) => {
    state.extra = { ...state.extra, ...extra }
    render()
  }
  return {
    controller,
    input,
    hidden,
    form,
    state,
    request,
    params: () => params,
    render,
    beforeInput,
    typeText,
    nativeInput,
    key,
    blur,
    set,
  }
}

describe('CurrencyInputController', () => {
  it('prevents typing and writes the grouped text and caret in the same task', () => {
    const { input, request, typeText, beforeInput } = setup()
    typeText('123')
    expect(beforeInput('insertText', '4')).toBe(true)
    expect(input.value).toBe('$1,234')
    expect(input.selectionStart).toBe(6)
    expect(request.mock.calls.at(-1)?.[0]).toBe('1234')
    expect(request.mock.calls.at(-1)?.[1]).toMatchObject({
      reason: 'input-change',
      formattedValue: '$1,234',
    })
  })

  it('writes the canonical value to the hidden input', () => {
    const { hidden, typeText } = setup()
    typeText('1234.5')
    expect(hidden.value).toBe('1234.5')
  })

  it('reports a digit past the precision and changes nothing', () => {
    const { input, request, typeText, beforeInput, params } = setup()
    typeText('12.34')
    request.mockClear()
    expect(beforeInput('insertText', '5')).toBe(true)
    expect(input.value).toBe('$12.34')
    expect(request).not.toHaveBeenCalled()
    expect(params().onInvalid).toHaveBeenCalledWith(
      '$12.345',
      expect.objectContaining({ reason: 'input-change' }),
    )
  })

  it('types a minus sign as a pending sign, then a negative value', () => {
    const { input, state, typeText } = setup()
    typeText('-')
    expect(input.value).toBe('−')
    expect(state.value).toBe(null)
    typeText('5')
    expect(state.value).toBe('-5')
    expect(input.value).toBe('−$5')
  })

  it('rejects a minus sign when min does not allow negatives', () => {
    const { input, typeText, params } = setup({ min: 0 })
    typeText('5')
    input.setSelectionRange(0, 0)
    typeText('-')
    expect(input.value).toBe('$5')
    expect(params().onInvalid).toHaveBeenCalled()
  })

  it('leaves the text and caret when the change is canceled', () => {
    const { input, request, typeText, beforeInput } = setup()
    typeText('12')
    request.mockImplementationOnce((_value, details) => details.cancel())
    beforeInput('insertText', '3')
    expect(input.value).toBe('$12')
    expect(input.selectionStart).toBe(3)
  })

  it('writes the rendered text back when the value is not kept', () => {
    const { input, state, typeText, beforeInput } = setup()
    typeText('12')
    state.ignore = true
    beforeInput('insertText', '3')
    expect(input.value).toBe('$12')
  })

  it('reports a paste with its own reason', () => {
    const { input, state, request, beforeInput } = setup()
    beforeInput('insertFromPaste', '$1,234.56')
    expect(state.value).toBe('1234.56')
    expect(input.value).toBe('$1,234.56')
    expect(request.mock.calls[0][1].reason).toBe('input-paste')
  })

  it('reads an autofill without beforeinput', () => {
    const { input, state, request, nativeInput } = setup()
    nativeInput('1234.5')
    expect(state.value).toBe('1234.5')
    expect(input.value).toBe('$1,234.50')
    expect(request.mock.calls[0][1].reason).toBe('input-change')
  })

  it('writes the previous text and selection back for a text it cannot read', () => {
    const { input, state, typeText, nativeInput, params } = setup()
    typeText('12')
    input.value = '$1x2'
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }))
    expect(input.value).toBe('$12')
    expect(input.selectionStart).toBe(3)
    expect(state.value).toBe('12')
    expect(params().onInvalid).toHaveBeenCalledWith('$1x2', expect.anything())
    nativeInput('$12')
    expect(state.value).toBe('12')
  })

  it('pads to the currency precision on blur and commits once', () => {
    const { input, state, typeText, blur, params } = setup()
    typeText('12.5')
    blur()
    expect(input.value).toBe('$12.50')
    expect(state.value).toBe('12.5')
    expect(params().onCommit).toHaveBeenCalledTimes(1)
    expect(params().onCommit).toHaveBeenCalledWith(
      '12.5',
      expect.objectContaining({ reason: 'input-blur' }),
    )
  })

  it('commits a cleared field with input-clear', () => {
    const { input, typeText, beforeInput, blur, params } = setup()
    typeText('5')
    beforeInput('deleteContentBackward')
    expect(input.value).toBe('')
    blur()
    expect(params().onCommit).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'input-clear' }),
    )
  })

  it('does not commit on a blur without an edit', () => {
    const { blur, params } = setup({ value: '5' })
    blur()
    expect(params().onCommit).not.toHaveBeenCalled()
  })

  it('shows the plain amount while focused with formatOnBlur', () => {
    const { input, blur } = setup({ value: '1234.5', formatOnBlur: true }, false)
    expect(input.value).toBe('$1,234.50')
    input.focus()
    expect(input.value).toBe('1234.50')
    blur()
    expect(input.value).toBe('$1,234.50')
  })

  it('pads a value in fixedDecimalEntry and shifts digits in from the right', () => {
    const { input, state, typeText } = setup({ fixedDecimalEntry: true })
    typeText('1234')
    expect(input.value).toBe('$12.34')
    expect(state.value).toBe('12.34')
  })

  it('reports an outside value that rounds to the precision once', () => {
    const { state, request, render } = setup({}, false)
    state.ignore = true
    state.value = '1.005'
    render()
    render()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe('1.01')
    expect(request.mock.calls[0][1].reason).toBe('none')
  })

  it('formats a value from outside and clears the history', () => {
    const { input, state, typeText, render, key } = setup()
    typeText('5')
    state.value = '123'
    render()
    expect(input.value).toBe('$123.00')
    key({ code: 'KeyZ', key: 'z', ctrlKey: true })
    key({ code: 'KeyZ', key: 'z', metaKey: true })
    expect(input.value).toBe('$123.00')
  })

  it('rewrites the text with a new currency and keeps the caret on the same digit', () => {
    const { input, state, typeText, set } = setup()
    typeText('1234')
    input.setSelectionRange(4, 4)
    set({ currency: 'EUR' })
    expect(input.value).toBe('€1,234.00')
    expect(input.selectionStart).toBe(4)
    expect(state.value).toBe('1234')
  })

  it('rounds the value to a currency with less precision', () => {
    const { state, request, set } = setup({ value: '12.5' }, false)
    set({ currency: 'JPY' })
    expect(state.value).toBe('13')
    expect(request.mock.calls.at(-1)?.[1].reason).toBe('none')
  })

  it.skipIf(!isJSDOM)(
    'undoes and redoes with Ctrl+Z and Ctrl+Shift+Z outside Apple platforms',
    () => {
      vi.spyOn(platform.os, 'mac', 'get').mockReturnValue(false)
      const { input, typeText, key } = setup()
      typeText('123')
      expect(key({ code: 'KeyZ', key: 'z', ctrlKey: true })).toBe(true)
      expect(input.value).toBe('$12')
      expect(key({ code: 'KeyZ', key: 'Z', ctrlKey: true, shiftKey: true })).toBe(true)
      expect(input.value).toBe('$123')
    },
  )

  it.skipIf(!isJSDOM)('on Android, writes its own text back when Backspace deleted again', () => {
    vi.spyOn(platform.os, 'android', 'get').mockReturnValue(true)
    const { input, state, typeText, beforeInput } = setup()
    typeText('123')
    beforeInput('deleteContentBackward')
    expect(input.value).toBe('$12')
    input.value = '$1'
    input.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }))
    expect(input.value).toBe('$12')
    expect(state.value).toBe('12')
  })

  it('requests the default value on a form reset', async () => {
    const { input, hidden, form, request, typeText, render } = setup(
      { defaultValue: '1234.5' },
      false,
    )
    input.focus()
    typeText('9')
    request.mockClear()
    form.reset()
    vi.advanceTimersByTime(0)
    render()
    vi.runAllTimers()
    expect(request.mock.calls[0][0]).toBe('1234.5')
    expect(request.mock.calls[0][1].reason).toBe('form-reset')
    expect(hidden.value).toBe('1234.5')
  })

  it('reports a text typed before registration once and keeps a server spelling silent', () => {
    const request = vi.fn()
    const typed = new CurrencyInputController(() => baseParams({ request }))
    const first = document.createElement('input')
    first.value = '$12'
    document.body.append(first)
    typed.registerInput(first)
    typed.connect()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe('12')
    expect(request.mock.calls[0][1].reason).toBe('input-change')

    const silent = vi.fn()
    const server = new CurrencyInputController(() =>
      baseParams({ request: silent, value: '1000', currency: 'JPY', locale: 'ja-JP' }),
    )
    const second = document.createElement('input')
    second.value = '￥1,000'
    document.body.append(second)
    server.registerInput(second)
    server.connect()
    expect(silent).not.toHaveBeenCalled()
    expect(second.value).toBe(server.model().text)
  })

  it.skipIf(!isJSDOM)('derives inputmode from the device only after connecting', () => {
    vi.spyOn(platform.os, 'ios', 'get').mockReturnValue(true)
    const controller = new CurrencyInputController(() => baseParams())
    expect(controller.model().inputMode).toBe('decimal')
    controller.connect()
    expect(controller.model().inputMode).toBe('text')
    controller.dispose()
  })

  it('writes the range attributes and the Symbol text', () => {
    const controller = new CurrencyInputController(() =>
      baseParams({ value: '5', min: '1', max: 5000, currency: 'EUR', locale: 'de-DE' }),
    )
    const model = controller.model()
    expect(model).toMatchObject({
      min: '1',
      max: '5000',
      symbol: '€',
      side: 'inline-end',
      filled: true,
    })
    expect(model.text).toBe('5,00\u00a0€')
  })

  it('warns once for an invalid value and an invalid bound', () => {
    const controller = new CurrencyInputController(() =>
      baseParams({ value: 'abc', controlled: true, min: 'x' }),
    )
    controller.model()
    expect(warned('`value`')).toBe(true)
    expect(warned('`min`')).toBe(true)
  })

  it('warns about Root props and a type on the Input', () => {
    warnCurrencyInputInputProps({ type: 'number', name: 'price' })
    expect(warned('type="number"')).toBe(true)
    expect(warned('`name`')).toBe(true)
  })

  it('removes every listener on dispose and stays disposable', () => {
    const { controller, input } = setup()
    controller.dispose()
    controller.dispose()
    const event = new InputEvent('beforeinput', {
      inputType: 'insertText',
      data: '5',
      cancelable: true,
    })
    expect(input.dispatchEvent(event)).toBe(true)
  })
})
