// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import type { PhoneInputMetadata } from '@hamur/ui-core'
import { PhoneInputController } from '../src/phone-input'
import type { PhoneInputControllerParams } from '../src/phone-input'
import { metadata } from '../../ui-core/test/phone-input-fixture'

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

type Overrides = Partial<PhoneInputControllerParams>

function setup(overrides: Overrides = {}) {
  const state = {
    value: overrides.value ?? '',
    country: overrides.country === undefined ? null : overrides.country,
    loaded: undefined as PhoneInputMetadata | undefined,
  }
  const requestValue = vi.fn((value: string, details: any) => {
    if (!details.isCanceled) state.value = value
  })
  const requestCountry = vi.fn((country: string | null, details: any) => {
    if (!details.isCanceled) state.country = country
  })
  const seedCountry = vi.fn((country: string) => {
    state.country = country
  })
  const onInvalid = vi.fn()
  let params: PhoneInputControllerParams
  const build = () => {
    params = {
      metadata,
      format: 'international',
      defaultValue: '',
      defaultCountry: null,
      normalizeValue: undefined,
      loadMetadata: undefined,
      disabled: false,
      readOnly: false,
      controlled: false,
      countryControlled: false,
      hasValueChangeHandler: true,
      setFocused: vi.fn(),
      loaded: (group) => {
        state.loaded = { ...state.loaded, ...group }
      },
      onInvalid,
      ...overrides,
      metadata: { ...(overrides.metadata ?? metadata), ...state.loaded },
      value: state.value,
      country: state.country,
      requestValue,
      requestCountry,
      seedCountry,
    }
  }
  build()
  const controller = new PhoneInputController(() => params)
  const form = document.createElement('form')
  const input = document.createElement('input')
  input.value = controller.model().text
  const hidden = document.createElement('input')
  form.append(input, hidden)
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
  input.focus()
  const beforeInput = (inputType: string, data: string | null = null) => {
    const event = new InputEvent('beforeinput', {
      inputType,
      data,
      cancelable: true,
      bubbles: true,
    })
    input.dispatchEvent(event)
    render()
  }
  const typeText = (text: string) => {
    for (const char of Array.from(text)) beforeInput('insertText', char)
  }
  const backspace = (times = 1) => {
    for (let index = 0; index < times; index += 1) beforeInput('deleteContentBackward')
  }
  const nativeInput = (text: string, inputType?: string) => {
    input.value = text
    input.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }))
    render()
  }
  return {
    controller,
    input,
    state,
    requestValue,
    requestCountry,
    seedCountry,
    onInvalid,
    render,
    beforeInput,
    typeText,
    backspace,
    nativeInput,
  }
}

describe('PhoneInputController', () => {
  it('formats the national digits as they are typed and reports E.164', () => {
    const { input, state, requestValue, typeText } = setup({ country: 'TR' })
    typeText('5321234567')
    expect(input.value).toBe('532 123 45 67')
    expect(state.value).toBe('+905321234567')
    expect(requestValue.mock.calls.at(-1)![1]).toMatchObject({
      reason: 'input-change',
      country: 'TR',
      callingCode: '90',
      nationalNumber: '5321234567',
      formattedValue: '532 123 45 67',
      possible: true,
      lengthError: null,
    })
  })

  it('drops a typed trunk prefix under international and shows it under national', () => {
    const international = setup({ country: 'TR' })
    international.typeText('0532')
    expect(international.input.value).toBe('532')
    expect(international.state.value).toBe('+90532')
    document.body.innerHTML = ''
    const national = setup({ country: 'TR', format: 'national' })
    national.typeText('0532')
    expect(national.input.value).toBe('0532')
    expect(national.state.value).toBe('+90532')
  })

  it('removes digits, not separators, on Backspace, and keeps the country after the last one', () => {
    const { input, state, requestCountry, typeText, backspace } = setup({ country: 'TR' })
    typeText('5321')
    expect(input.value).toBe('532 1')
    backspace()
    expect(input.value).toBe('532')
    backspace(3)
    expect(input.value).toBe('')
    expect(state.value).toBe('')
    expect(state.country).toBe('TR')
    expect(requestCountry).not.toHaveBeenCalled()
  })

  it('follows a typed calling code, and not a deletion back into another', () => {
    const { input, state, requestCountry, typeText, backspace } = setup({ country: 'TR' })
    typeText('+447700900123')
    expect(input.value).toBe('+44 7700 900123')
    expect(state.country).toBe('GB')
    expect(state.value).toBe('+447700900123')
    expect(requestCountry.mock.calls[0][1].reason).toBe('input-change')
    backspace(11)
    expect(input.value).toBe('+4')
    expect(state.country).toBe('GB')
  })

  it('writes the + itself without a country', () => {
    const { input, state, typeText } = setup()
    typeText('90532')
    expect(input.value).toBe('+90 532')
    expect(state.value).toBe('+90532')
    expect(state.country).toBe('TR')
  })

  it.each([
    { format: 'international', text: '+1 (303) 555-1212', shown: '+1 303-555-1212' },
    { format: 'national', text: '+1 (303) 555-1212', shown: '(303) 555-1212' },
    { format: 'national', text: '001 303 555 1212', shown: '(303) 555-1212' },
    { format: 'national', text: '(303) 555-1212', shown: '(303) 555-1212' },
  ] as const)('reads a pasted $text as one number under $format', ({ format, text, shown }) => {
    const { input, state, requestValue, beforeInput } = setup({ country: 'TR', format })
    beforeInput('insertFromPaste', text)
    if (text.startsWith('(')) {
      expect(state.value).toBe('+903035551212')
      return
    }
    expect(state.value).toBe('+13035551212')
    expect(state.country).toBe('US')
    expect(input.value).toBe(shown)
    expect(requestValue.mock.calls.at(-1)![1].reason).toBe('input-paste')
  })

  it('reads an autofill without beforeinput as one number', () => {
    const { input, state, nativeInput } = setup({ country: 'TR', format: 'national' })
    nativeInput('+44 7700 900123')
    expect(state.value).toBe('+447700900123')
    expect(state.country).toBe('GB')
    expect(input.value).toBe('07700 900123')
  })

  it('reads Arabic-Indic digits', () => {
    const { input, state, typeText } = setup({ country: 'TR' })
    typeText('٥٣٢')
    expect(input.value).toBe('532')
    expect(state.value).toBe('+90532')
  })

  it('rejects letters and a number longer than the region takes', () => {
    const { input, state, onInvalid, typeText, beforeInput } = setup({ country: 'US' })
    typeText('303a')
    expect(onInvalid).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('303')
    typeText('5551212')
    beforeInput('insertText', '9')
    expect(state.value).toBe('+13035551212')
    expect(onInvalid).toHaveBeenCalledTimes(2)
    beforeInput('insertFromPaste', 'call me')
    expect(onInvalid).toHaveBeenCalledTimes(3)
  })

  it('restores a value as the national digits of its region', () => {
    const { controller, input, state, requestCountry, seedCountry } = setup({
      value: '+447700900123',
    })
    expect(input.value).toBe('7700 900123')
    expect(controller.model().country).toBe('GB')
    expect(state.country).toBe('GB')
    expect(seedCountry.mock.calls).toEqual([['GB']])
    expect(requestCountry).not.toHaveBeenCalled()
  })

  it('reports the region of an outside value while the country is controlled', () => {
    const { state, requestCountry, seedCountry } = setup({
      value: '+447700900123',
      countryControlled: true,
    })
    expect(state.country).toBe('GB')
    expect(seedCountry).not.toHaveBeenCalled()
    expect(requestCountry.mock.calls[0][1].reason).toBe('none')
  })

  it('reports the region of a value set after the first render', () => {
    const { state, requestCountry, render } = setup()
    state.value = '+447700900123'
    render()
    expect(state.country).toBe('GB')
    expect(requestCountry.mock.calls[0][1].reason).toBe('none')
  })

  it('keeps the national digits when a country is picked', () => {
    const { controller, input, state, typeText, render } = setup({ country: 'TR' })
    typeText('5321234567')
    controller.pick('DE', undefined)
    render()
    expect(state.country).toBe('DE')
    expect(state.value).toBe('+495321234567')
    expect(input.value).not.toContain('+')
  })

  it('gives the hidden input the pattern of the region and the value', () => {
    const { controller, typeText } = setup({ country: 'TR' })
    typeText('532')
    expect(controller.model().pattern).toBe('\\+90(?:\\d{7}|\\d{10}|\\d{12,13})')
    expect(controller.model().formValue).toBe('+90532')
  })

  it('asks loadMetadata once for a missing group and formats once it arrives', async () => {
    const codes: PhoneInputMetadata = { TR: { callingCode: '90', nationalPrefix: '0' } }
    const loadMetadata = vi.fn(() => Promise.resolve({ TR: metadata.TR }))
    const { input, state, requestValue, typeText, render } = setup({
      country: 'TR',
      metadata: codes,
      loadMetadata,
    })
    typeText('5321234567')
    expect(input.value).toBe('5321234567')
    const calls = requestValue.mock.calls.length
    await vi.runAllTimersAsync()
    render()
    expect(loadMetadata).toHaveBeenCalledTimes(1)
    expect(loadMetadata).toHaveBeenCalledWith('90')
    expect(input.value).toBe('532 123 45 67')
    expect(state.value).toBe('+905321234567')
    expect(requestValue.mock.calls.length).toBe(calls)
  })

  it('restores the default value and country on form reset', async () => {
    const { input, state, beforeInput } = setup({
      country: 'TR',
      defaultValue: '+905321234567',
      defaultCountry: 'TR',
      value: '+905321234567',
    })
    input.setSelectionRange(0, input.value.length)
    beforeInput('insertFromPaste', '+447700900123')
    expect(state.country).toBe('GB')
    input.form!.reset()
    await vi.runAllTimersAsync()
    expect(state.value).toBe('+905321234567')
    expect(state.country).toBe('TR')
  })
})
