// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInstance } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { DEFAULT_FORM, fieldPrimitive } from '../../src/field'
import type { FieldApi } from '../../src/field'
import {
  paymentCardCvcPrimitive,
  paymentCardExpiryPrimitive,
  paymentCardNumberPrimitive,
  paymentCardPrimitive,
} from '../../src/payment-card'
import type { PaymentCardInputApi } from '../../src/payment-card'
import { bindPart } from '../../src/primitive'
import { FieldControlLink } from '../../src/primitive/fieldControl'

const VISA = '4111111111111111'
const AMEX = '378282246310005'
const MASTERCARD = '5555555555554444'

const PRIMITIVES = {
  number: paymentCardNumberPrimitive,
  expiry: paymentCardExpiryPrimitive,
  cvc: paymentCardCvcPrimitive,
}
type Name = keyof typeof PRIMITIVES
type Options = Record<string, unknown>

let cleanups: (() => void)[] = []

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 22), toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  for (const cleanup of cleanups.toReversed()) cleanup()
  cleanups = []
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  resetWarnings()
})

const make = (primitive: object, options: Options, env: 'browser' | 'server' = 'browser') => {
  const instance = createInstance(primitive as never, { host: { env }, options } as never)
  cleanups.push(() => (instance as AnyInstance).destroy())
  return instance as AnyInstance
}

/** Renders a slot's attributes into an element, `value` as the property a framework writes. */
function render(instance: AnyInstance, slot: string, element: Element) {
  const stop = instance.part(slot as never).watch(
    () => ({}),
    ({ attrs }) => {
      for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined) element.removeAttribute(name)
        else if (name === 'value') (element as HTMLInputElement).value = value
        else element.setAttribute(name, value)
      }
    },
  )
  cleanups.push(stop)
}

interface CardSetup {
  root?: Options
  number?: Options | null
  expiry?: Options | null
  cvc?: Options | null
  /** The Field of each input. */
  field?: Options
  /** Text in the visible inputs before they bind. */
  typed?: Partial<Record<Name, string>>
}

/** The card as a renderer mounts it: each input in a Field of its own, committed by `commit`. */
function setup(given: CardSetup = {}) {
  const root = make(paymentCardPrimitive, given.root ?? {})
  const form = document.createElement('form')
  const card = document.createElement('div')
  const brand = document.createElement('span')
  form.append(card)
  document.body.append(form)
  render(root, 'root', card)
  render(root, 'brand', brand)

  const mount = (name: Name) => {
    const options = given[name]
    if (options === null) return undefined
    const instance = make(PRIMITIVES[name], { root, hasValueChangeHandler: true, ...options })
    const api = instance.api as unknown as PaymentCardInputApi
    const field = make(fieldPrimitive, { ...given.field })
    const input = document.createElement('input')
    const hidden = document.createElement('input')
    card.append(input, hidden)
    input.value = given.typed?.[name] ?? api.model().text
    render(instance, 'root', input)
    render(instance, 'input', hidden)
    const link = new FieldControlLink(instance)
    const { fieldControl } = instance.primitive.capabilities as Record<string, any>
    const commit = () => {
      const context = (field.api as FieldApi).context(field.state, field.options)
      ;(context.validation.inputRef as { current: unknown }).current = hidden
      const params = link.prepare({
        value: fieldControl.value(instance.state, instance.options),
        id: name,
        controlId: undefined,
        name: undefined,
        disabled: undefined,
        labelledBy: undefined,
        ariaLabel: undefined,
        field: context as never,
        form: DEFAULT_FORM as never,
        labelable: {
          controlId: name,
          labelId: undefined,
          registerControlId: undefined,
          resetControlId() {},
          getDescriptionProps: () => ({}),
        },
      })
      link.write(params)
      instance.commit()
      link.sync(params)
    }
    input.addEventListener('blur', () => link.blurred())
    commit()
    cleanups.push(bindPart(instance, 'root', input), bindPart(instance, 'input', hidden))
    const validity = () =>
      field.state as unknown as { validityData: { state: ValidityState; error: string } }
    return {
      instance,
      input,
      hidden,
      commit,
      valid: () => validity().validityData.state.valid as boolean | null,
      error: () => validity().validityData.error,
      update: (next: Options) => {
        instance.update({ root, hasValueChangeHandler: true, ...options, ...next } as never)
        commitAll()
      },
    }
  }
  const controls = { number: mount('number'), expiry: mount('expiry'), cvc: mount('cvc') }
  const commitAll = () => {
    for (let pass = 0; pass < 2; pass += 1) {
      for (const control of Object.values(controls)) control?.commit()
    }
  }
  commitAll()

  const send = (
    element: HTMLInputElement,
    inputType: string,
    data: string | null = null,
    cancelable = true,
  ) => {
    element.dispatchEvent(
      new InputEvent('beforeinput', { inputType, data, cancelable, bubbles: true }),
    )
    commitAll()
  }
  return {
    root,
    form,
    card,
    brand,
    number: controls.number!,
    expiry: controls.expiry!,
    cvc: controls.cvc!,
    commitAll,
    send,
    type(element: HTMLInputElement, text: string) {
      element.focus()
      for (const char of text) send(document.activeElement as HTMLInputElement, 'insertText', char)
    },
    /** An edit the browser makes itself: its `beforeinput` cannot be cancelled, or never came. */
    native(
      element: HTMLInputElement,
      inputType: string,
      data: string | null = null,
      announced = true,
    ) {
      if (announced) send(element, inputType, data, false)
      const text = data ?? ''
      let start = element.selectionStart!
      let end = element.selectionEnd!
      if (data === null && start === end) {
        if (inputType.endsWith('Forward')) end += 1
        else start -= 1
      }
      element.value = element.value.slice(0, start) + text + element.value.slice(end)
      element.setSelectionRange(start + text.length, start + text.length)
      element.dispatchEvent(new InputEvent('input', { inputType, data, bubbles: true }))
      commitAll()
    },
    /** An `input` with no `inputType`, as an autofill makes. */
    fill(element: HTMLInputElement, text: string) {
      element.value = text
      element.dispatchEvent(new Event('input', { bubbles: true }))
      commitAll()
    },
    key(element: HTMLInputElement, key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      commitAll()
      return event.defaultPrevented
    },
    rootUpdate(next: Options) {
      root.update({ ...given.root, ...next } as never)
      commitAll()
    },
  }
}

describe('paymentCardPrimitive', () => {
  describe('the inputs', () => {
    it('have the autofill tokens, the format and no maxlength', () => {
      const { number, expiry, cvc } = setup()
      const read = (element: Element, name: string) => element.getAttribute(name)
      expect([number, expiry, cvc].map(({ input }) => read(input, 'autocomplete'))).toEqual([
        'cc-number',
        'cc-exp',
        'cc-csc',
      ])
      expect(read(expiry.input, 'placeholder')).toBe('MM/YY')
      for (const { input } of [number, expiry, cvc]) {
        expect(read(input, 'type')).toBe('text')
        expect(read(input, 'inputmode')).toBe('numeric')
        expect(input.hasAttribute('maxlength')).toBe(false)
      }
    })

    it('take an autofill section, a format and a hidden code from the app', () => {
      const { number, expiry, cvc } = setup({
        number: { autoComplete: 'billing cc-number' },
        expiry: { placeholder: 'AA/YY' },
        cvc: { type: 'password' },
      })
      expect(number.input.getAttribute('autocomplete')).toBe('billing cc-number')
      expect(expiry.input.getAttribute('placeholder')).toBe('AA/YY')
      expect(cvc.input.getAttribute('type')).toBe('password')
    })

    it('submit nothing without a name, and the digits with one', () => {
      const values = { number: { defaultValue: VISA }, expiry: { defaultValue: '1229' } }
      const plain = setup(values)
      expect(plain.number.input.hasAttribute('name')).toBe(false)
      expect([...new FormData(plain.form)]).toEqual([])
      const named = setup({
        number: { ...values.number, name: 'number' },
        expiry: { ...values.expiry, name: 'expiry' },
      })
      expect(named.number.input.hasAttribute('name')).toBe(false)
      expect([...new FormData(named.form)]).toEqual([
        ['number', VISA],
        ['expiry', '1229'],
      ])
    })

    it('put no digit of a value in an attribute but `value`', () => {
      const { card, number, expiry, cvc, type } = setup()
      type(number.input, VISA)
      type(expiry.input, '1129')
      type(cvc.input, '987')
      const values = Array.from(card.querySelectorAll('*'))
        .concat(card)
        .flatMap((element) => Array.from(element.attributes))
        .filter(({ name }) => name !== 'value')
        .map(({ value }) => value)
      expect(values).toContain('visa')
      for (const value of values) expect(value).not.toMatch(/4111|1129|987/)
    })

    it('follow `disabled` and `readOnly` of the Root', () => {
      const { number, rootUpdate, type } = setup({ root: { readOnly: true } })
      expect(number.input.hasAttribute('readonly')).toBe(true)
      expect(number.input.getAttribute('data-readonly')).toBe('')
      type(number.input, '4')
      expect(number.input.value).toBe('')
      rootUpdate({ readOnly: false, disabled: true })
      expect(number.input.disabled).toBe(true)
      expect(number.hidden.disabled).toBe(true)
      expect(number.input.getAttribute('data-disabled')).toBe('')
    })
  })

  describe('the brand', () => {
    it('is on every part and named by the Brand', () => {
      const { root, card, brand, number, cvc, type } = setup()
      const label = () => root.part('brand' as never).evaluate().state as { label: string }
      expect(card.hasAttribute('data-brand')).toBe(false)
      expect(label().label).toBe('')
      type(number.input, '37')
      for (const element of [card, brand, number.input, cvc.input]) {
        expect(element.getAttribute('data-brand')).toBe('american-express')
      }
      expect(label().label).toBe('American Express')
    })

    it('reports each change once, with the event, and not the initial one', () => {
      const onBrandChange = vi.fn()
      const { number, type, send } = setup({
        root: { onBrandChange },
        number: { defaultValue: '4' },
      })
      expect(onBrandChange).not.toHaveBeenCalled()
      send(number.input, 'deleteContentBackward')
      type(number.input, '3782')
      expect(onBrandChange.mock.calls.map(([brand]) => brand)).toEqual([null, 'american-express'])
      expect(onBrandChange.mock.calls[1][1].reason).toBe('input-change')
      expect(onBrandChange.mock.calls[1][1].event.type).toBe('beforeinput')
    })

    it('follows a controlled value', () => {
      const onBrandChange = vi.fn()
      const { card, number } = setup({ root: { onBrandChange }, number: { value: '' } })
      number.update({ value: MASTERCARD })
      expect(number.input.value).toBe('5555 5555 5555 4444')
      expect(card.getAttribute('data-brand')).toBe('mastercard')
      expect(onBrandChange).toHaveBeenCalledTimes(1)
    })

    it('is empty on the server, where the number is already grouped', () => {
      const root = make(paymentCardPrimitive, {}, 'server')
      const number = make(PRIMITIVES.number, { root, defaultValue: AMEX }, 'server')
      const { attrs } = number.part('root' as never).evaluate()
      expect(attrs['data-brand']).toBe(undefined)
      expect((number.api as unknown as PaymentCardInputApi).model().text).toBe('3782 822463 10005')
    })
  })

  describe('the edits', () => {
    it('reports the number with its brand, groups and error', () => {
      const onValueChange = vi.fn()
      const { number, type } = setup({ number: { onValueChange } })
      type(number.input, VISA)
      expect(number.input.value).toBe('4111 1111 1111 1111')
      expect(number.hidden.value).toBe(VISA)
      expect(onValueChange.mock.calls[14]).toMatchObject([
        VISA.slice(0, 15),
        { reason: 'input-change', brand: 'visa', complete: false, error: 'incomplete' },
      ])
      expect(onValueChange.mock.calls[15]).toMatchObject([
        VISA,
        { formattedValue: '4111 1111 1111 1111', complete: true, error: null },
      ])
    })

    it('reports the expiry with its month, year and error', () => {
      const onValueChange = vi.fn()
      const { expiry, type } = setup({ expiry: { onValueChange } })
      type(expiry.input, '526')
      expect(expiry.input.value).toBe('05/26')
      expect(onValueChange.mock.calls.at(-1)).toMatchObject([
        '0526',
        { month: 5, year: 2026, complete: true, error: 'expired' },
      ])
    })

    it.each(['12/2029', '2029-12', '12/29'])('takes %s from an autofill as 1229', (text) => {
      const { expiry, fill } = setup()
      fill(expiry.input, text)
      expect(expiry.input.value).toBe('12/29')
      expect(expiry.hidden.value).toBe('1229')
    })

    it('takes a number from an autofill', () => {
      const { number, fill } = setup()
      fill(number.input, AMEX)
      expect(number.input.value).toBe('3782 822463 10005')
    })

    it('takes a character whose `beforeinput` could not be cancelled', () => {
      const { expiry } = setup({ expiry: { defaultValue: '122' } })
      expiry.input.value = '12/29'
      expiry.input.dispatchEvent(
        new InputEvent('input', { inputType: 'insertText', data: '9', bubbles: true }),
      )
      expect(expiry.input.value).toBe('12/29')
      expect(expiry.hidden.value).toBe('1229')
    })

    it.each([
      { announced: true, name: 'after a `beforeinput` that cannot be cancelled' },
      { announced: false, name: 'with no `beforeinput`' },
    ])('makes an edit of the browser once, at its caret, $name', ({ announced }) => {
      const onValueChange = vi.fn()
      const { number, native } = setup({ number: { defaultValue: '41111234', onValueChange } })
      const { input, hidden } = number
      const edited = (at: number, inputType: string, data?: string) => {
        input.setSelectionRange(at, at)
        native(input, inputType, data ?? null, announced)
        return [hidden.value, input.value, input.selectionStart]
      }
      expect(edited(2, 'insertText', '1')).toEqual(['411111234', '4111 1123 4', 3])
      expect(edited(4, 'deleteContentForward')).toEqual(['41111234', '4111 1234', 5])
      expect(edited(5, 'deleteContentBackward')).toEqual(['4111234', '4111 234', 3])
      expect(edited(1, 'deleteContentForward')).toEqual(['411234', '4112 34', 1])
      expect(onValueChange).toHaveBeenCalledTimes(4)
    })

    it.each([
      { part: 'number', text: '3782822463100059', name: 'a number longer than its brand' },
      { part: 'number', text: `${VISA}1105`, name: 'a number longer than any' },
      { part: 'expiry', text: '12/2945', name: 'an expiry with a year too long' },
      { part: 'cvc', text: '12345', name: 'a code longer than any' },
    ] as const)('takes nothing of $name', ({ part, text }) => {
      const onValueInvalid = vi.fn()
      const card = setup({ [part]: { onValueInvalid } })
      const { input, hidden } = card[part]
      card.send(input, 'insertFromPaste', text)
      expect(hidden.value).toBe('')
      card.fill(input, text)
      expect(input.value).toBe('')
      expect(hidden.value).toBe('')
      expect(onValueInvalid.mock.calls.map(([attempted]) => attempted)).toEqual([text, text])
    })

    it('keeps every digit of a value from outside that is too long, as an invalid value', () => {
      const tooLong = `${VISA}1105`
      const { number, expiry, cvc, send } = setup({
        typed: { number: tooLong },
        expiry: { defaultValue: '12/2945' },
        cvc: { defaultValue: '12345' },
      })
      expect(number.hidden.value).toBe(tooLong)
      expect(expiry.hidden.value).toBe('122945')
      expect(expiry.input.value).toBe('12/2945')
      expect(cvc.hidden.value).toBe('12345')
      for (const { hidden } of [number, expiry, cvc]) {
        expect(hidden.validity.patternMismatch).toBe(true)
      }
      expiry.input.setSelectionRange(7, 7)
      send(expiry.input, 'deleteContentBackward')
      expect(expiry.hidden.value).toBe('12294')
    })

    it('takes the text typed before the inputs bound', () => {
      const onValueChange = vi.fn()
      const { number, card } = setup({ typed: { number: '37828' }, number: { onValueChange } })
      expect(number.input.value).toBe('3782 8')
      expect(onValueChange.mock.calls[0][0]).toBe('37828')
      expect(card.getAttribute('data-brand')).toBe('american-express')
    })

    it('undoes and redoes', () => {
      const { expiry, type, key } = setup()
      type(expiry.input, '12')
      expect(key(expiry.input, 'z', { code: 'KeyZ', ctrlKey: true })).toBe(true)
      expect(expiry.input.value).toBe('1')
      key(expiry.input, 'y', { code: 'KeyY', ctrlKey: true })
      expect(expiry.input.value).toBe('12')
    })

    it('puts back an edit the app cancels or does not take', () => {
      const cancels = setup({
        number: { onValueChange: (_: string, details: { cancel(): void }) => details.cancel() },
      })
      cancels.type(cancels.number.input, '4')
      expect(cancels.number.input.value).toBe('')
      const ignores = setup({ number: { value: '4', onValueChange: vi.fn() } })
      ignores.type(ignores.number.input, '1')
      expect(ignores.number.input.value).toBe('4')
    })

    it('reports a completed value and a refused character', () => {
      const onValueComplete = vi.fn()
      const onValueInvalid = vi.fn()
      const { expiry, type } = setup({ expiry: { onValueComplete, onValueInvalid } })
      type(expiry.input, '13')
      expect(expiry.input.value).toBe('1')
      expect(onValueInvalid.mock.calls).toMatchObject([['13', { reason: 'input-change' }]])
      expect(onValueComplete).not.toHaveBeenCalled()
      type(expiry.input, '229')
      expect(onValueComplete.mock.calls).toMatchObject([['1229', { reason: 'input-change' }]])
    })

    it('returns to the default value with its form', () => {
      const { form, number, commitAll, type } = setup({ number: { defaultValue: '4' } })
      number.input.setSelectionRange(1, 1)
      type(number.input, '2')
      expect(number.hidden.value).toBe('42')
      form.reset()
      vi.advanceTimersByTime(1)
      commitAll()
      vi.advanceTimersByTime(1)
      expect(number.input.value).toBe('4')
      expect(number.hidden.value).toBe('4')
    })
  })

  describe('validity', () => {
    it('accepts a Visa of 16 and of 19 digits', () => {
      const { number, type } = setup()
      type(number.input, VISA)
      expect(number.hidden.validity.valid).toBe(true)
      type(number.input, '1')
      expect(number.hidden.validity.patternMismatch).toBe(true)
      type(number.input, '10')
      expect(number.hidden.value).toBe(`${VISA}110`)
      expect(number.hidden.validity.patternMismatch).toBe(false)
    })

    it('has the message of each error', () => {
      const { number, expiry, type, rootUpdate } = setup({
        root: { labels: { expired: 'Too late' } },
        number: { defaultValue: '4111111111111112' },
      })
      expect(number.hidden.validationMessage).toBe('Check the card number.')
      type(expiry.input, '526')
      expect(expiry.hidden.validationMessage).toBe('Too late')
      rootUpdate({ acceptedBrands: ['mastercard'] })
      expect(number.hidden.validationMessage).toBe('This type of card is not accepted.')
    })

    it('clears the message once the value is right', () => {
      const { number, send, type } = setup({ number: { defaultValue: '4111111111111112' } })
      expect(number.hidden.validity.customError).toBe(true)
      number.input.setSelectionRange(19, 19)
      send(number.input, 'deleteContentBackward')
      type(number.input, '1')
      expect(number.hidden.validity.valid).toBe(true)
    })

    it('shows nothing in the Field before it validates', () => {
      const { number, type } = setup({ field: { validationMode: 'onBlur' } })
      type(number.input, '4111')
      expect(number.valid()).toBe(null)
      number.input.blur()
      expect(number.valid()).toBe(false)
    })

    it('judges a typed code again when the brand changes', () => {
      const { number, cvc, type, send } = setup({ field: { validationMode: 'onBlur' } })
      type(number.input, VISA)
      type(cvc.input, '123')
      cvc.input.blur()
      expect(cvc.valid()).toBe(true)
      number.input.focus()
      number.input.setSelectionRange(0, number.input.value.length)
      send(number.input, 'insertFromPaste', AMEX)
      expect(cvc.input.value).toBe('123')
      expect(cvc.hidden.validity.patternMismatch).toBe(true)
      expect(cvc.valid()).toBe(false)
      type(cvc.input, '4')
      expect(cvc.input.value).toBe('1234')
      cvc.input.blur()
      expect(cvc.valid()).toBe(true)
    })

    describe('when the month ends with the page open', () => {
      const nextMonth = () => vi.setSystemTime(new Date(2027, 0, 1))

      it.each([
        { name: 'shown', wake: () => document.dispatchEvent(new Event('visibilitychange')) },
        { name: 'focused', wake: () => window.dispatchEvent(new Event('focus')) },
      ])('judges the expiry again once the page is $name', ({ wake }) => {
        const { expiry, type, commitAll } = setup({ field: { validationMode: 'onBlur' } })
        type(expiry.input, '1226')
        expiry.input.blur()
        commitAll()
        expect(expiry.valid()).toBe(true)
        nextMonth()
        wake()
        expect(expiry.hidden.validationMessage).toBe('This card has expired.')
        expect(expiry.valid()).toBe(false)
      })

      it('stops a submit the browser validated with the last month', () => {
        const { form, expiry } = setup({ expiry: { defaultValue: '1226' } })
        const submitted = vi.fn((event: Event) => event.preventDefault())
        const invalid = vi.fn()
        form.addEventListener('submit', submitted)
        expiry.hidden.addEventListener('invalid', invalid)
        form.requestSubmit()
        expect(submitted).toHaveBeenCalledTimes(1)
        nextMonth()
        form.requestSubmit()
        expect(submitted).toHaveBeenCalledTimes(1)
        expect(invalid).toHaveBeenCalled()
      })

      it('is judged before the submit handler of a form that validates by itself', () => {
        const { form, expiry } = setup({ expiry: { defaultValue: '1226' } })
        form.noValidate = true
        const messages: string[] = []
        form.addEventListener('submit', (event) => {
          event.preventDefault()
          messages.push(expiry.hidden.validationMessage)
        })
        form.requestSubmit()
        nextMonth()
        form.requestSubmit()
        expect(messages).toEqual(['', 'This card has expired.'])
      })

      it('stops watching once it is unbound', () => {
        const { expiry } = setup({ expiry: { defaultValue: '1226' } })
        for (const cleanup of cleanups.toReversed()) cleanup()
        cleanups = []
        nextMonth()
        window.dispatchEvent(new Event('focus'))
        expect(expiry.hidden.validationMessage).toBe('')
      })
    })

    it('shows a judged error in the language of new labels', () => {
      const { expiry, rootUpdate } = setup({
        field: { validationMode: 'onBlur' },
        expiry: { defaultValue: '0526' },
      })
      expiry.input.focus()
      expiry.input.blur()
      expect(expiry.error()).toBe('This card has expired.')
      rootUpdate({ labels: { expired: 'Diese Karte ist abgelaufen.' } })
      expect(expiry.hidden.validationMessage).toBe('Diese Karte ist abgelaufen.')
      expect(expiry.error()).toBe('Diese Karte ist abgelaufen.')
    })

    it('does not judge a code no one has validated', () => {
      const { number, cvc, type } = setup()
      type(cvc.input, '123')
      expect(cvc.hidden.validity.valid).toBe(true)
      type(number.input, '37')
      expect(cvc.hidden.validity.valid).toBe(false)
      expect(cvc.valid()).toBe(null)
    })
  })

  describe('autoAdvance', () => {
    it('leaves focus where it is by default', () => {
      const { number, expiry, type, key } = setup()
      type(number.input, MASTERCARD)
      expect(document.activeElement).toBe(number.input)
      expiry.input.focus()
      expect(key(expiry.input, 'Backspace')).toBe(false)
      expect(document.activeElement).toBe(expiry.input)
    })

    it('moves on once nothing can follow the typed value', () => {
      const { number, expiry, cvc, type } = setup({ root: { autoAdvance: true } })
      type(number.input, MASTERCARD)
      expect(document.activeElement).toBe(expiry.input)
      type(expiry.input, '1229')
      expect(document.activeElement).toBe(cvc.input)
      type(cvc.input, '123')
      expect(document.activeElement).toBe(cvc.input)
    })

    it('stays in a Visa of 16 digits, which can have 19', () => {
      const { number, type } = setup({ root: { autoAdvance: true } })
      type(number.input, VISA)
      expect(number.input.getAttribute('data-complete')).toBe('')
      expect(document.activeElement).toBe(number.input)
    })

    it('stays in an expired date', () => {
      const { expiry, type } = setup({ root: { autoAdvance: true } })
      type(expiry.input, '1125')
      expect(document.activeElement).toBe(expiry.input)
    })

    it('does not move on a paste, an autofill, an undo or a controlled value', () => {
      const { number, send, fill, key } = setup({ root: { autoAdvance: true } })
      number.input.focus()
      send(number.input, 'insertFromPaste', MASTERCARD)
      expect(document.activeElement).toBe(number.input)
      send(number.input, 'deleteContentBackward')
      key(number.input, 'z', { code: 'KeyZ', ctrlKey: true })
      expect(number.input.value).toBe('5555 5555 5555 4444')
      expect(document.activeElement).toBe(number.input)
      fill(number.input, '')
      fill(number.input, MASTERCARD)
      expect(document.activeElement).toBe(number.input)
      const controlled = setup({ root: { autoAdvance: true }, expiry: { value: '122' } })
      controlled.expiry.input.focus()
      controlled.expiry.update({ value: '1229' })
      expect(document.activeElement).toBe(controlled.expiry.input)
    })

    it('waits for the character of a `beforeinput` that cannot be cancelled', () => {
      const { expiry, cvc, send, native } = setup({
        root: { autoAdvance: true },
        expiry: { defaultValue: '122' },
      })
      expiry.input.focus()
      expiry.input.setSelectionRange(4, 4)
      send(expiry.input, 'insertText', '9', false)
      vi.advanceTimersByTime(1)
      expect(document.activeElement).toBe(expiry.input)
      expect(expiry.input.value).toBe('12/2')
      native(expiry.input, 'insertText', '9')
      expect(expiry.input.value).toBe('12/29')
      expect(document.activeElement).toBe(cvc.input)
    })

    it.each([{ takes: true }, { takes: false }])(
      'waits for the app to take the digit of a controlled value, takes: $takes',
      ({ takes }) => {
        const onValueComplete = vi.fn()
        const { expiry, cvc, commitAll } = setup({
          root: { autoAdvance: true },
          expiry: { value: '122', onValueComplete },
        })
        expiry.input.focus()
        expiry.input.dispatchEvent(
          new InputEvent('beforeinput', { inputType: 'insertText', data: '9', cancelable: true }),
        )
        expect(expiry.input.value).toBe('12/29')
        expect(document.activeElement).toBe(expiry.input)
        expect(onValueComplete).not.toHaveBeenCalled()
        if (takes) expiry.update({ value: '1229' })
        else commitAll()
        expect(expiry.input.value).toBe(takes ? '12/29' : '12/2')
        expect(document.activeElement).toBe(takes ? cvc.input : expiry.input)
        expect(onValueComplete).toHaveBeenCalledTimes(takes ? 1 : 0)
      },
    )

    it('goes back from an empty input on Backspace, deleting nothing', () => {
      const { expiry, cvc, key } = setup({
        root: { autoAdvance: true },
        expiry: { defaultValue: '1229' },
      })
      cvc.input.focus()
      expect(key(cvc.input, 'Backspace', { repeat: true })).toBe(false)
      expect(document.activeElement).toBe(cvc.input)
      expect(key(cvc.input, 'Backspace')).toBe(true)
      expect(document.activeElement).toBe(expiry.input)
      expect(expiry.input.value).toBe('12/29')
      expect(expiry.input.selectionStart).toBe(5)
    })

    it('keeps Backspace in an input with a value and in the first one', () => {
      const { number, cvc, key, type } = setup({ root: { autoAdvance: true } })
      type(cvc.input, '1')
      expect(key(cvc.input, 'Backspace')).toBe(false)
      expect(document.activeElement).toBe(cvc.input)
      number.input.focus()
      expect(key(number.input, 'Backspace')).toBe(false)
      expect(document.activeElement).toBe(number.input)
    })
  })
})
