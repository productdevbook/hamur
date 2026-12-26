import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act } from '@mui/internal-test-utils'
import {
  afterTasks,
  blur,
  caretAtEnd,
  edit,
  focus,
  inputOnly,
  paste,
  pressDelete,
  resetForm,
  select,
  selection,
  setNativeValue,
  typeKeys,
  undoKeys,
  keyDown,
} from '../masked-input/fixtures'
import { reasons, settle, values } from '../neutral/timing'
import {
  AMEX,
  Card,
  ControlledNumber,
  MASTERCARD,
  VISA,
  VISA_19,
  brand,
  cvc,
  entries,
  expiry,
  form,
  get,
  hiddenOf,
  month,
  number,
  ported,
  queryError,
  root,
} from './fixtures'

async function type(input: HTMLInputElement, text: string) {
  await focus(input)
  await caretAtEnd(input)
  await typeKeys(input, text)
}

async function click(testId: string) {
  await act(async () => {
    get(testId).click()
  })
  await settle()
}

const inputs = () => [number(), expiry(), cvc()]

describe.skipIf(!ported)('<PaymentCard />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders three text inputs with their autofill tokens and no name or maxlength', async () => {
      await render(<Card named />)

      expect(inputs().map((input) => input.getAttribute('autocomplete'))).toEqual([
        'cc-number',
        'cc-exp',
        'cc-csc',
      ])
      for (const input of inputs()) {
        expect(input).toHaveAttribute('type', 'text')
        expect(input).toHaveAttribute('inputmode', 'numeric')
        expect(input).not.toHaveAttribute('name')
        expect(input).not.toHaveAttribute('maxlength')
      }
      expect(expiry()).toHaveAttribute('placeholder', 'MM/YY')
      expect(number()).not.toHaveAttribute('placeholder')
      expect(cvc()).not.toHaveAttribute('placeholder')
    })

    it('lets the app replace a token, the placeholder and the type of the security code', async () => {
      await render(
        <Card
          numberProps={{ autoComplete: 'billing cc-number' }}
          expiryProps={{ placeholder: 'AA/YY' }}
          cvcProps={{ type: 'password' }}
        />,
      )

      expect(number()).toHaveAttribute('autocomplete', 'billing cc-number')
      expect(expiry()).toHaveAttribute('placeholder', 'AA/YY')
      expect(cvc()).toHaveAttribute('type', 'password')
    })

    it('names each input by its Field label and describes the number with the brand', async () => {
      await render(<Card />)

      await type(number(), VISA)

      expect(number()).toHaveAccessibleName('Card number')
      expect(expiry()).toHaveAccessibleName('Expiry date (MM/YY)')
      expect(cvc()).toHaveAccessibleName('Security code')
      expect(number()).toHaveAccessibleDescription('Visa')
    })

    it('marks the parts with their data-slot', async () => {
      await render(<Card />)

      expect([root(), brand(), ...inputs()].map((part) => part.getAttribute('data-slot'))).toEqual([
        'payment-card',
        'payment-card-brand',
        'payment-card-number',
        'payment-card-expiry',
        'payment-card-cvc',
      ])
    })
  })

  describe('brand', () => {
    it('is absent while the digits can still be several brands and set once one is certain', async () => {
      const onBrandChange = vi.fn()
      await render(<Card rootProps={{ onBrandChange }} />)

      await type(number(), '6')
      expect(brand().textContent).toBe('')
      expect(root()).not.toHaveAttribute('data-brand')
      expect(onBrandChange).not.toHaveBeenCalled()

      await typeKeys(number(), '011')
      expect(brand().textContent).toBe('Discover')
      expect(values(onBrandChange)).toEqual(['discover'])
      for (const part of [root(), brand(), ...inputs()]) {
        expect(part).toHaveAttribute('data-brand', 'discover')
      }
    })

    it('tells Troy from Discover inside 65', async () => {
      await render(<Card />)

      await type(number(), '65')
      expect(brand().textContent).toBe('')

      await typeKeys(number(), '0052')
      expect(brand().textContent).toBe('Troy')
    })

    it('reports null when the brand is deleted', async () => {
      const onBrandChange = vi.fn()
      await render(<Card rootProps={{ onBrandChange }} />)
      await type(number(), '4')

      await pressDelete(number(), 'Backspace')

      expect(values(onBrandChange)).toEqual(['visa', null])
      expect(root()).not.toHaveAttribute('data-brand')
    })

    it('uses the name from labels', async () => {
      await render(<Card rootProps={{ labels: { brands: { visa: 'Visa card' } } }} />)

      await type(number(), '4')

      expect(brand().textContent).toBe('Visa card')
    })

    it('recognizes a brand of the app table', async () => {
      const brands = [
        { id: 'club', label: 'Club', prefixes: ['7'], lengths: [12], gaps: [6], codeLength: 3 },
      ]
      await render(<Card rootProps={{ brands }} />)

      await type(number(), '7000005')

      expect(brand().textContent).toBe('Club')
      expect(number().value).toBe('700000 5')
    })
  })

  describe('number', () => {
    it('groups by the brand while typing and submits digits', async () => {
      const onValueChange = vi.fn()
      await render(<Card numberProps={{ onValueChange }} />)

      await type(number(), AMEX)

      expect(number().value).toBe('3782 822463 10005')
      expect(selection(number())).toEqual([17, 17])
      expect(hiddenOf(number()).value).toBe(AMEX)
      expect(onValueChange.mock.lastCall![0]).toBe(AMEX)
      expect(onValueChange.mock.lastCall![1]).toMatchObject({
        reason: 'input-change',
        brand: 'american-express',
        formattedValue: '3782 822463 10005',
        complete: true,
        error: null,
      })
    })

    it('keeps the caret at its digit when typing regroups the number', async () => {
      await render(<Card numberProps={{ defaultValue: '3123456789012' }} />)
      expect(number().value).toBe('3123 4567 8901 2')
      await focus(number())
      await select(number(), 1)

      await typeKeys(number(), '7')

      expect(number().value).toBe('3712 345678 9012')
      expect(selection(number())).toEqual([2, 2])
    })

    it('keeps the caret at its digit when deleting regroups the number', async () => {
      await render(<Card numberProps={{ defaultValue: '37123456789012' }} />)
      await focus(number())
      await select(number(), 2)

      await pressDelete(number(), 'Backspace')

      expect(number().value).toBe('3123 4567 8901 2')
      expect(selection(number())).toEqual([1, 1])
    })

    it.each([
      { name: 'Backspace after a space', key: 'Backspace' as const, at: 5, caret: 3 },
      { name: 'Delete before a space', key: 'Delete' as const, at: 4, caret: 5 },
    ])('removes the digit beside the separator on $name', async ({ key, at, caret }) => {
      await render(<Card numberProps={{ defaultValue: '41234567' }} />)
      await focus(number())
      await select(number(), at)

      await pressDelete(number(), key)

      expect(hiddenOf(number()).value).toBe(key === 'Backspace' ? '4124567' : '4123567')
      expect(selection(number())).toEqual([caret, caret])
    })

    it.each([
      { name: '16', digits: VISA },
      { name: '19', digits: VISA_19 },
    ])('accepts a Visa number of $name digits', async ({ digits }) => {
      await render(<Card />)

      await type(number(), digits)

      expect(number()).toHaveAttribute('data-complete')
      expect(hiddenOf(number()).value).toBe(digits)
      expect(hiddenOf(number()).checkValidity()).toBe(true)
    })

    it('is not complete with a wrong check digit', async () => {
      await render(<Card />)

      await type(number(), '4111111111111112')

      expect(number()).not.toHaveAttribute('data-complete')
      expect(hiddenOf(number()).validationMessage).toBe('Check the card number.')
    })

    it('refuses a digit past the longest length of the brand', async () => {
      const onValueInvalid = vi.fn()
      await render(<Card numberProps={{ onValueInvalid }} />)

      await type(number(), `${AMEX}9`)

      expect(hiddenOf(number()).value).toBe(AMEX)
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })

    it('takes nothing of a pasted number that is too long', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Card numberProps={{ onValueChange, onValueInvalid }} />)
      await focus(number())

      await paste(number(), '3782822463100059')

      expect(number().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(values(onValueInvalid)).toEqual(['3782822463100059'])
    })

    it('makes an edit of the browser that cannot be cancelled once, at its caret', async () => {
      await render(<Card numberProps={{ defaultValue: '41111234' }} />)
      await focus(number())
      await select(number(), 2)

      await edit(number(), 'insertText', { data: '1', cancelable: false })
      expect(number().value).toBe('4111 1123 4')
      expect(selection(number())).toEqual([3, 3])

      await select(number(), 4)
      await edit(number(), 'deleteContentForward', { cancelable: false })
      expect(number().value).toBe('4111 1234')
      expect(selection(number())).toEqual([5, 5])
    })

    it('takes a pasted number with spaces and dashes', async () => {
      const onValueChange = vi.fn()
      await render(<Card numberProps={{ onValueChange }} />)
      await focus(number())

      await paste(number(), '4111-1111 1111-1111')

      expect(number().value).toBe('4111 1111 1111 1111')
      expect(values(onValueChange)).toEqual([VISA])
      expect(reasons(onValueChange)).toEqual(['input-paste'])
    })

    it('takes a number filled in with no inputType', async () => {
      await render(<Card />)

      await inputOnly(number(), AMEX)

      expect(number().value).toBe('3782 822463 10005')
      expect(brand().textContent).toBe('American Express')
    })

    it('calls onValueComplete once when the number becomes complete', async () => {
      const onValueComplete = vi.fn()
      await render(<Card numberProps={{ onValueComplete }} />)

      await type(number(), VISA.slice(0, 15))
      expect(onValueComplete).not.toHaveBeenCalled()

      await typeKeys(number(), VISA.slice(15))
      expect(values(onValueComplete)).toEqual([VISA])
    })

    it('reports a rejected character and keeps the value', async () => {
      const onValueInvalid = vi.fn()
      await render(<Card numberProps={{ onValueInvalid }} />)

      await type(number(), '41a')

      expect(hiddenOf(number()).value).toBe('41')
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
    })
  })

  describe('expiry', () => {
    it.each([
      { name: 'a first digit from 2 to 9 is padded', typed: '5', text: '05' },
      { name: 'a separator after 1 gives January', typed: '1/', text: '01' },
      { name: 'a month past 12 is refused', typed: '13', text: '1' },
      { name: 'month 00 is refused', typed: '00', text: '0' },
      { name: 'four digits are grouped', typed: '1229', text: '12/29' },
    ])('$name', async ({ typed, text }) => {
      await render(<Card />)

      await type(expiry(), typed)

      expect(expiry().value.replace(/\/$/, '')).toBe(text)
    })

    it.each([
      { name: 'MM/YYYY', filled: '12/2029' },
      { name: 'YYYY-MM', filled: '2029-12' },
      { name: 'MM-YY', filled: '12-29' },
      { name: 'MMYY', filled: '1229' },
    ])('reads $name filled in with no inputType', async ({ filled }) => {
      const onValueChange = vi.fn()
      await render(<Card expiryProps={{ onValueChange }} />)

      await inputOnly(expiry(), filled)

      expect(expiry().value).toBe('12/29')
      expect(hiddenOf(expiry()).value).toBe('1229')
      expect(onValueChange.mock.lastCall![1]).toMatchObject({
        month: 12,
        year: 2029,
        complete: true,
        error: null,
      })
    })

    it('reads a pasted MM/YYYY', async () => {
      await render(<Card />)
      await focus(expiry())

      await paste(expiry(), '12/2029')

      expect(expiry().value).toBe('12/29')
    })

    it('accepts this month and rejects last month', async () => {
      await render(<Card />)

      await inputOnly(expiry(), month(0))
      expect(hiddenOf(expiry()).validationMessage).toBe('')

      await inputOnly(expiry(), month(-1))
      expect(hiddenOf(expiry()).validationMessage).toBe('This card has expired.')
    })

    it('rejects a year past maxYears', async () => {
      await render(<Card expiryProps={{ maxYears: 1 }} />)

      await inputOnly(expiry(), month(0))
      expect(hiddenOf(expiry()).validationMessage).toBe('')

      await inputOnly(expiry(), month(36))
      expect(hiddenOf(expiry()).validationMessage).toBe('Check the expiry year.')
    })
  })

  describe('security code', () => {
    it('takes three digits for a Visa and four for an American Express', async () => {
      await render(<Card />)

      await type(number(), '4')
      await type(cvc(), '1234')
      expect(cvc().value).toBe('123')
      expect(cvc()).toHaveAttribute('data-complete')

      await inputOnly(number(), '37')
      await settle()
      expect(cvc()).not.toHaveAttribute('data-complete')
      expect(hiddenOf(cvc())).toHaveAttribute('pattern', '\\d{4}')

      await type(cvc(), '4')
      expect(cvc().value).toBe('1234')
      expect(cvc()).toHaveAttribute('data-complete')
    })

    it('judges an already validated code again when the brand changes its length', async () => {
      await render(<Card fieldProps={{ validationMode: 'onBlur' }} />)
      await type(number(), '4')
      await type(cvc(), '123')
      await blur(cvc())
      expect(cvc()).not.toHaveAttribute('data-invalid')

      await inputOnly(number(), '37')
      await settle()

      expect(cvc()).toHaveAttribute('data-invalid')
      expect(get('cvc-incomplete')).toBeVisible()
    })
  })

  describe('auto advance', () => {
    it('never moves focus by default', async () => {
      await render(<Card />)

      await type(number(), MASTERCARD)
      expect(document.activeElement).toBe(number())

      await type(expiry(), '1229')
      expect(document.activeElement).toBe(expiry())
    })

    it('moves to the next card input once a typed digit fills the field, past other fields', async () => {
      await render(<Card holder rootProps={{ autoAdvance: true }} />)

      await type(number(), MASTERCARD)
      expect(document.activeElement).toBe(expiry())

      await typeKeys(expiry(), '1229')
      expect(document.activeElement).toBe(cvc())
    })

    it('stays in a 16 digit Visa, which may still grow to 19', async () => {
      await render(<Card rootProps={{ autoAdvance: true }} />)

      await type(number(), VISA)
      expect(document.activeElement).toBe(number())

      await typeKeys(number(), VISA_19.slice(16))
      expect(document.activeElement).toBe(expiry())
    })

    it('stays when the completed value has an error', async () => {
      await render(<Card rootProps={{ autoAdvance: true }} />)

      await type(expiry(), month(-1))

      expect(document.activeElement).toBe(expiry())
    })

    it.each([
      { name: 'a paste', fill: () => paste(number(), MASTERCARD) },
      { name: 'an autofill', fill: () => inputOnly(number(), MASTERCARD) },
    ])('does not move on $name', async ({ fill }) => {
      await render(<Card rootProps={{ autoAdvance: true }} />)
      await focus(number())

      await fill()
      await afterTasks()

      expect(hiddenOf(number()).value).toBe(MASTERCARD)
      expect(document.activeElement).toBe(number())
    })

    it('does not move on an undo that restores a complete value', async () => {
      await render(<Card rootProps={{ autoAdvance: true }} />)
      await focus(expiry())
      await typeKeys(expiry(), '1229')
      await focus(expiry())
      await caretAtEnd(expiry())
      expect(composingKey(expiry(), 'Backspace')).toBe(true)
      await pressDelete(expiry(), 'Backspace')

      await keyDown(expiry(), undoKeys(/Mac|iP/.test(navigator.platform)))

      expect(expiry().value).toBe('12/29')
      expect(document.activeElement).toBe(expiry())
    })

    it('does not move on a value the app sets', async () => {
      await render(<ControlledNumber rootProps={{ autoAdvance: true }} />)
      await focus(number())

      await click('set-amex')

      expect(number().value).toBe('3782 822463 10005')
      expect(document.activeElement).not.toBe(expiry())
    })

    it.each([{ frozen: false }, { frozen: true }])(
      'moves only once the app takes the digit of a controlled value, frozen: $frozen',
      async ({ frozen }) => {
        const onValueComplete = vi.fn()
        await render(
          <ControlledNumber
            initial={MASTERCARD.slice(0, 15)}
            frozen={frozen}
            rootProps={{ autoAdvance: true }}
            numberProps={{ onValueComplete }}
          />,
        )

        await type(number(), MASTERCARD.slice(15))
        await settle()

        expect(number().value).toBe(frozen ? '5555 5555 5555 444' : '5555 5555 5555 4444')
        expect(document.activeElement).toBe(frozen ? number() : expiry())
        expect(values(onValueComplete)).toEqual(frozen ? [] : [MASTERCARD])
      },
    )

    it('goes back from an empty input on Backspace and deletes with the next press', async () => {
      await render(<Card rootProps={{ autoAdvance: true }} />)
      await type(number(), MASTERCARD)

      expect(composingKey(expiry(), 'Backspace')).toBe(true)
      await pressDelete(expiry(), 'Backspace')
      expect(document.activeElement).toBe(number())
      expect(selection(number())).toEqual([19, 19])
      expect(hiddenOf(number()).value).toBe(MASTERCARD)

      await pressDelete(number(), 'Backspace')
      expect(hiddenOf(number()).value).toBe(MASTERCARD.slice(0, -1))
      expect(document.activeElement).toBe(number())
    })

    it('keeps focus on Backspace in an empty input without autoAdvance', async () => {
      await render(<Card />)
      await focus(cvc())

      await pressDelete(cvc(), 'Backspace')

      expect(document.activeElement).toBe(cvc())
    })
  })

  describe('validation', () => {
    it('shows no error while the user types', async () => {
      await render(<Card fieldProps={{ validationMode: 'onBlur' }} />)

      await type(number(), '4111')

      expect(number()).not.toHaveAttribute('data-invalid')
      expect(queryError('number-incomplete')).toBe(null)

      await blur(number())
      expect(number()).toHaveAttribute('data-invalid')
      expect(get('number-incomplete')).toBeVisible()
    })

    it('reports a required empty input as missing on submit', async () => {
      await render(
        <Card
          numberProps={{ required: true }}
          expiryProps={{ required: true }}
          cvcProps={{ required: true }}
        />,
      )

      await click('submit')

      for (const id of ['number', 'expiry', 'cvc']) {
        expect(get(`${id}-missing`)).toBeVisible()
      }
      for (const input of inputs()) {
        expect(input).toHaveAttribute('aria-required', 'true')
        expect(input).toHaveAttribute('aria-invalid', 'true')
      }
    })

    it.each([
      { name: 'the default message', rootProps: {}, message: 'This card has expired.' },
      { name: 'the label', rootProps: { labels: { expired: 'Too old.' } }, message: 'Too old.' },
    ])('shows an expired card with $name', async ({ rootProps, message }) => {
      await render(<Card rootProps={rootProps} />)
      await type(expiry(), month(-1))

      await click('submit')

      expect(get('expiry-custom')).toHaveTextContent(message)
    })

    it('shows a judged error in the language of new labels', async () => {
      const { setProps } = await render(<Card />)
      await type(expiry(), month(-1))
      await click('submit')
      expect(get('expiry-custom')).toHaveTextContent('This card has expired.')

      await setProps({ rootProps: { labels: { expired: 'Diese Karte ist abgelaufen.' } } })
      await settle()

      expect(get('expiry-custom')).toHaveTextContent('Diese Karte ist abgelaufen.')
    })

    it('judges the expiry with the month of the submit', async () => {
      const onFormSubmit = vi.fn()
      try {
        vi.setSystemTime(new Date(2026, 11, 22))
        await render(<Card formProps={{ onFormSubmit }} />)
        await type(expiry(), '1226')
        await click('submit')
        expect(onFormSubmit).toHaveBeenCalledTimes(1)

        vi.setSystemTime(new Date(2027, 0, 1))
        await click('submit')

        expect(onFormSubmit).toHaveBeenCalledTimes(1)
        expect(get('expiry-custom')).toHaveTextContent('This card has expired.')
      } finally {
        vi.useRealTimers()
      }
    })

    it('rejects a brand that is not accepted', async () => {
      await render(<Card rootProps={{ acceptedBrands: ['visa'] }} />)
      await type(number(), AMEX)

      await click('submit')

      expect(get('number-custom')).toHaveTextContent('This type of card is not accepted.')
    })

    it('never clears a value on an error', async () => {
      await render(<Card />)
      await type(number(), '4111111111111112')

      await click('submit')

      expect(number().value).toBe('4111 1111 1111 1112')
    })

    it('runs the validate of the Field with the digits', async () => {
      const validate = vi.fn(() => null)
      await render(<Card fieldProps={{ validate, validationMode: 'onBlur' }} />)
      await type(number(), VISA)

      await blur(number())

      expect((validate.mock.lastCall as unknown[])[0]).toBe(VISA)
    })
  })

  describe('forms and privacy', () => {
    it('submits nothing without a name', async () => {
      await render(<Card />)

      await type(number(), VISA)
      await type(expiry(), '1229')
      await type(cvc(), '123')

      expect(entries()).toEqual([])
    })

    it('submits the digits under the names of the Fields', async () => {
      await render(<Card named />)

      await type(number(), VISA)
      await type(expiry(), '1229')
      await type(cvc(), '123')

      expect(entries()).toEqual([
        ['number', VISA],
        ['expiry', '1229'],
        ['cvc', '123'],
      ])
    })

    it('submits under the name of the part', async () => {
      await render(<Card numberProps={{ name: 'card' }} />)

      await type(number(), VISA)

      expect(entries()).toEqual([['card', VISA]])
    })

    it('writes no digit of the card into any attribute but value', async () => {
      await render(<Card named formProps={{ onFormSubmit: vi.fn() }} />)

      await type(number(), VISA)
      await type(expiry(), '1229')
      await click('submit')

      const written = Array.from(form().querySelectorAll('*')).flatMap((element) =>
        Array.from(element.attributes)
          .filter((attribute) => attribute.name !== 'value')
          .map((attribute) => attribute.value),
      )
      expect(written.filter((value) => /4111|1111|1229|12\/29/.test(value))).toEqual([])
    })

    it('restores the default values and the brand on reset', async () => {
      const onValueChange = vi.fn()
      await render(<Card numberProps={{ defaultValue: AMEX, onValueChange }} />)
      await focus(number())
      await inputOnly(number(), VISA)

      await resetForm(form())

      expect(number().value).toBe('3782 822463 10005')
      expect(brand().textContent).toBe('American Express')
      expect(reasons(onValueChange).at(-1)).toBe('form-reset')
    })
  })

  describe('state', () => {
    it('follows a controlled value set from outside and reports the brand', async () => {
      const onBrandChange = vi.fn()
      await render(<ControlledNumber rootProps={{ onBrandChange }} />)

      await click('set-amex')

      expect(number().value).toBe('3782 822463 10005')
      expect(values(onBrandChange)).toEqual(['american-express'])
      expect(onBrandChange.mock.lastCall![1].reason).toBe('none')
    })

    it('undoes an edit the app did not take', async () => {
      const onNumberChange = vi.fn()
      await render(<ControlledNumber frozen onNumberChange={onNumberChange} />)

      await type(number(), '4')

      expect(onNumberChange).toHaveBeenCalledTimes(1)
      expect(number().value).toBe('')
    })

    it.each([
      { name: 'disabled', attribute: 'disabled', data: 'data-disabled' },
      { name: 'readOnly', attribute: 'readonly', data: 'data-readonly' },
    ])('passes $name from the Root to every input', async ({ name, attribute, data }) => {
      await render(<Card rootProps={{ [name]: true }} />)

      expect(root()).toHaveAttribute(data)
      for (const input of inputs()) {
        expect(input).toHaveAttribute(attribute)
        expect(input).toHaveAttribute(data)
      }
    })

    it('marks a filled and focused input', async () => {
      await render(<Card />)
      expect(number()).not.toHaveAttribute('data-filled')

      await type(number(), '4')

      expect(number()).toHaveAttribute('data-filled')
      expect(number()).toHaveAttribute('data-focused')
      expect(expiry()).not.toHaveAttribute('data-filled')
    })
  })

  describe('server and hydration', () => {
    it('renders the formatted defaults and no brand, then the brand on hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Card numberProps={{ defaultValue: VISA }} expiryProps={{ defaultValue: '1229' }} />,
      )
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement
      expect(server('number').getAttribute('value')).toBe('4111 1111 1111 1111')
      expect(server('expiry').getAttribute('value')).toBe('12/29')
      expect(server('expiry')).toHaveAttribute('placeholder', 'MM/YY')
      expect(server('brand').textContent).toBe('')
      expect(server('root')).not.toHaveAttribute('data-brand')

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(brand().textContent).toBe('Visa')
    })

    it('takes text put in the number before hydration', async () => {
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(<Card numberProps={{ onValueChange }} />)
      setNativeValue(
        container.querySelector('[data-testid="number"]') as HTMLInputElement,
        '4111 1111 1111 1111',
      )

      await hydrate()
      await settle()

      expect(values(onValueChange)).toEqual([VISA])
      expect(number().value).toBe('4111 1111 1111 1111')
    })
  })

  describe.skipIf(isJSDOM)('real keys', () => {
    it('types, moves on and goes back with the real keyboard', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Card rootProps={{ autoAdvance: true }} />)
      await focus(number())

      await act(async () => browserUser.keyboard(`${MASTERCARD}1229`))
      await settle()
      expect(number().value).toBe('5555 5555 5555 4444')
      expect(expiry().value).toBe('12/29')
      expect(document.activeElement).toBe(cvc())

      await act(async () => browserUser.keyboard('{Backspace}'))
      await settle()
      expect(document.activeElement).toBe(expiry())
      expect(expiry().value).toBe('12/29')
    })

    it('judges the expiry when Tab leaves it', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Card fieldProps={{ validationMode: 'onBlur' }} />)
      await focus(expiry())
      await act(async () => browserUser.keyboard('1220'))
      await settle()
      expect(get('expiry-field')).not.toHaveAttribute('data-touched')

      await act(async () => browserUser.keyboard('{Tab}'))
      await settle()

      expect(document.activeElement).toBe(cvc())
      expect(get('expiry-custom')).toHaveTextContent('This card has expired.')
      expect(get('cvc-field')).toHaveAttribute('data-focused')
    })

    it('undoes and redoes a typed digit', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Card />)
      await focus(expiry())
      await act(async () => browserUser.keyboard('122'))
      await settle()

      await act(async () => browserUser.keyboard('{Control>}z{/Control}'))
      await settle()
      expect(expiry().value).not.toBe('12/2')

      await act(async () => browserUser.keyboard('{Control>}{Shift>}z{/Shift}{/Control}'))
      await settle()
      expect(expiry().value).toBe('12/2')
    })
  })

  it('takes a deletion by the browser', async () => {
    await render(<Card numberProps={{ defaultValue: '4111' }} />)
    await focus(number())
    await caretAtEnd(number())

    await edit(number(), 'deleteWordBackward')

    expect(hiddenOf(number()).value).toBe('')
  })
})
