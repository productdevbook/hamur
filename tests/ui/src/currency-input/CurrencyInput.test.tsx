import * as React from 'react'
import { scratchElements } from '../neutral/formattedInput'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  ACCOUNTING,
  Accounting,
  Amount,
  Arabic,
  Big,
  BlurFormat,
  Controlled,
  CurrencyInput,
  Dinar,
  Disabled,
  Euro,
  Fixed,
  Franc,
  Guilder,
  InForm,
  MINUS,
  Outside,
  OutsideEuro,
  Price,
  Range,
  ReadOnly,
  Real,
  Rtl,
  Rupee,
  SPECS,
  Shekel,
  Switch,
  Toggled,
  Two,
  Yen,
  afterDigit,
  afterTasks,
  beforeInput,
  blur,
  byTestId,
  choose,
  composition,
  description,
  details,
  digitsBefore,
  dispatchBeforeInput,
  edit,
  editPastUndoLimit,
  entries,
  focus,
  form,
  hidden,
  input,
  inputOnly,
  keyDown,
  label,
  money,
  outsideText,
  paste,
  plainText,
  ported,
  pressDelete,
  reasons,
  redoKeys,
  resetForm,
  root,
  select,
  selection,
  setNativeValue,
  settle,
  sideOf,
  symbolOf,
  symbolPart,
  tick,
  transferOf,
  typeKeys,
  undoKeys,
  useWarningClock,
  values,
  withMark,
} from './fixtures'

const platformState = vi.hoisted(() => ({ android: false, apple: false, ios: false }))

vi.mock('../../../../packages/ui-utils/src/platform/index.ts', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    platform: {
      ...actual.platform,
      os: {
        ...actual.platform.os,
        get android() {
          return platformState.android
        },
        get mac() {
          return platformState.apple
        },
        get ios() {
          return platformState.ios
        },
        get apple() {
          return platformState.apple || platformState.ios
        },
        get windows() {
          return false
        },
        get linux() {
          return !platformState.android && !platformState.apple && !platformState.ios
        },
      },
    },
  }
})

const A = SPECS.Amount
const P = SPECS.Price
const BIG = '12345678901234567890.12'

const TYPE_REFUSED = /^(?=[^]*CurrencyInput\.Input)(?=[^]*\btype\b)(?=[^]*\bnumber\b)/
const inputPropWarning = (prop: string) =>
  new RegExp(`^(?=[^]*CurrencyInput\\.Input)(?=[^]*CurrencyInput\\.Root)(?=[^]*\\b${prop}\\b)`)
const INVALID_CURRENCY = /^(?=[^]*CurrencyInput\.Root)(?=[^]*\bcurrency\b)(?=[^]*\bUS\b)/
const INVALID_VALUE = /^(?=[^]*CurrencyInput\.Root)(?=[^]*\bvalue\b)(?=[^]*\babc\b)/
const NUMBER_VALUE = /^(?=[^]*CurrencyInput\.Root)(?=[^]*\bvalue\b)(?=[^]*\bnumber\b)/
const FRACTION_ORDER =
  /^(?=[^]*CurrencyInput\.Root)(?=[^]*minimumFractionDigits)(?=[^]*maximumFractionDigits)/
const FRACTION_BOUNDS = /^(?=[^]*CurrencyInput\.Root)(?=[^]*maximumFractionDigits)(?=[^]*\b101\b)/
const INLINE_SYMBOL = /^(?=[^]*CurrencyInput\.Symbol)(?=[^]*currencyPlacement)(?=[^]*\binline\b)/
const INVALID_BOUND = /^(?=[^]*CurrencyInput\.Root)(?=[^]*\bmin\b)(?=[^]*\babc\b)/
const UNHANDLED_VALUE = /^(?=[^]*CurrencyInput\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/
const NO_INPUT = /^(?=[^]*CurrencyInput\.Root)(?=[^]*CurrencyInput\.Input)/

async function flushWarnings() {
  await tick(50)
}

async function enter(element: HTMLInputElement, text: string) {
  await focus(element)
  await typeKeys(element, text)
}

async function selectAll(element: HTMLInputElement) {
  await select(element, 0, element.value.length)
}

async function clickWithoutFocus(element: HTMLElement) {
  await act(async () => {
    element.click()
  })
}

const atEnd = (element: HTMLInputElement) => [element.value.length, element.value.length]
const at = (offset: number) => [offset, offset]
const formatted = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].formattedValue)
const prefixes = (digits: string) =>
  Array.from({ length: digits.length }, (_, index) => digits.slice(0, index + 1))

function snapshot(suffix: string) {
  const element = input(suffix)
  return {
    value: hidden(suffix).value,
    text: element.value,
    selection: selection(element),
    digits: digitsBefore(element.value, element.selectionStart ?? 0),
  }
}

async function typeAndRecord(suffix: string, digits: string) {
  const seen: Array<ReturnType<typeof snapshot>> = []
  await focus(input(suffix))
  for (const digit of digits) {
    await typeKeys(input(suffix), digit)
    seen.push(snapshot(suffix))
  }
  return seen
}

async function backspaceAfterGroup(suffix: string) {
  await select(input(suffix), afterDigit(input(suffix).value, 1) + 1)
  await pressDelete(input(suffix), 'Backspace')
  return snapshot(suffix)
}

describe.skipIf(!ported)('<CurrencyInput />', () => {
  const { render, renderToString } = createRenderer()
  const { outsideForm, plainInput, cleanup } = scratchElements()

  afterEach(() => {
    platformState.android = false
    platformState.apple = false
    platformState.ios = false
    cleanup()
  })

  describe('markup', () => {
    it('renders the Input as a text input with no role, aria-roledescription, aria-valuenow, name, required, min, max, step or placeholder', async () => {
      await render(<Price />)

      expect(input().tagName).toBe('INPUT')
      expect(input()).toHaveAttribute('type', 'text')
      for (const name of [
        'role',
        'aria-roledescription',
        'aria-valuenow',
        'name',
        'required',
        'min',
        'max',
        'step',
        'placeholder',
      ]) {
        expect(input()).not.toHaveAttribute(name)
      }
    })

    it('names the Input "Price" by Field.Label and describes it by the Description', async () => {
      await render(<Price />)

      expect(input().id).not.toBe('')
      expect(screen.getByRole('textbox', { name: 'Price' })).toBe(input())
      expect(label()).toHaveAttribute('for', input().id)
      expect(input().getAttribute('aria-labelledby')?.split(' ')).toContain(label().id)
      expect(input().getAttribute('aria-describedby')?.split(' ')).toContain(description().id)
    })

    it('writes autocomplete="off", autocorrect="off" and spellcheck="false", and the app autoComplete and inputMode win', async () => {
      await render(<Price />)
      await render(
        <Price
          suffix="-app"
          inputProps={{ autoComplete: 'transaction-amount', inputMode: 'numeric' }}
        />,
      )

      expect(input()).toHaveAttribute('autocomplete', 'off')
      expect(input()).toHaveAttribute('autocorrect', 'off')
      expect(input()).toHaveAttribute('spellcheck', 'false')
      expect(input('-app')).toHaveAttribute('autocomplete', 'transaction-amount')
      expect(input('-app')).toHaveAttribute('inputmode', 'numeric')
    })

    it('derives inputmode with no device mocked: decimal for Price and Amount, numeric for Yen', async () => {
      await render(<Price />)
      await render(<Amount suffix="-amount" />)
      await render(<Yen suffix="-yen" />)
      await settle()

      expect(input()).toHaveAttribute('inputmode', 'decimal')
      expect(input('-amount')).toHaveAttribute('inputmode', 'decimal')
      expect(input('-yen')).toHaveAttribute('inputmode', 'numeric')
    })

    it('derives inputmode on iOS: text for Amount, decimal for Price, numeric for Yen', async () => {
      platformState.ios = true
      await render(<Amount />)
      await render(<Price suffix="-price" />)
      await render(<Yen suffix="-yen" />)
      await settle()

      expect(input()).toHaveAttribute('inputmode', 'text')
      expect(input('-price')).toHaveAttribute('inputmode', 'decimal')
      expect(input('-yen')).toHaveAttribute('inputmode', 'numeric')
    })

    it('derives inputmode on Android: numeric for Amount, decimal for Price, numeric for Yen', async () => {
      platformState.android = true
      await render(<Amount />)
      await render(<Price suffix="-price" />)
      await render(<Yen suffix="-yen" />)
      await settle()

      expect(input()).toHaveAttribute('inputmode', 'numeric')
      expect(input('-price')).toHaveAttribute('inputmode', 'decimal')
      expect(input('-yen')).toHaveAttribute('inputmode', 'numeric')
    })

    it('renders the hidden input as the Root’s last child with its type, tabindex, aria-hidden, name, step, min and value', async () => {
      await render(<Price rootProps={{ defaultValue: '1234.5' }} />)
      const last = root().lastElementChild as HTMLInputElement

      expect(last).not.toBe(input())
      expect(last.tagName).toBe('INPUT')
      expect(last).toHaveAttribute('type', 'number')
      expect(last).toHaveAttribute('tabindex', '-1')
      expect(last).toHaveAttribute('aria-hidden', 'true')
      expect(last).toHaveAttribute('name', 'price')
      expect(last).toHaveAttribute('step', 'any')
      expect(last).toHaveAttribute('min', '0')
      expect(last.value).toBe('1234.5')
    })

    it('puts aria-required on the Input and required on the hidden input only for Range', async () => {
      await render(<Range />)

      expect(input()).toHaveAttribute('aria-required', 'true')
      expect(input()).not.toHaveAttribute('required')
      expect(hidden()).toHaveAttribute('required')
    })

    it('sets data-filled on the Root and the Input only with a value, and data-negative only below zero', async () => {
      await render(<Amount />)
      await render(<Amount suffix="-filled" rootProps={{ defaultValue: '12' }} />)
      await render(<Amount suffix="-negative" rootProps={{ defaultValue: '-12' }} />)

      for (const element of [root(), input()]) {
        expect(element).not.toHaveAttribute('data-filled')
        expect(element).not.toHaveAttribute('data-negative')
      }
      for (const element of [root('-filled'), input('-filled')]) {
        expect(element).toHaveAttribute('data-filled')
        expect(element).not.toHaveAttribute('data-negative')
      }
      for (const element of [root('-negative'), input('-negative')]) {
        expect(element).toHaveAttribute('data-filled')
        expect(element).toHaveAttribute('data-negative')
      }
    })

    it('keeps every digit of a very long amount in the visible price', async () => {
      const integer = '1234567890'.repeat(32)
      await render(<Price rootProps={{ defaultValue: `${integer}.25` }} />)
      expect(input().value.replaceAll(',', '')).toBe(`$${integer}.25`)
    })

    it('shows the formatted 1234.5 in Price and an empty text in the empty Price', async () => {
      await render(<Price rootProps={{ defaultValue: '1234.5' }} />)
      await render(<Price suffix="-empty" />)

      expect(input().value).toBe(money(P, '1234.5'))
      expect(input('-empty').value).toBe('')
    })
  })

  describe('typing and grouping', () => {
    it('shows the grouped 1234567 after typing it in Amount, with one onValueChange per digit', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)

      await enter(input(), '1234567')

      expect(input().value).toBe(money(A, '1234567', 0))
      expect(values(onValueChange)).toEqual(prefixes('1234567'))
      expect(reasons(onValueChange)).toEqual(prefixes('1234567').map(() => 'input-change'))
      expect(formatted(onValueChange)).toEqual(
        prefixes('1234567').map((value) => money(A, value, 0)),
      )
      expect(hidden().value).toBe('1234567')
    })

    it('collapses the caret right after each typed digit, across each inserted group mark', async () => {
      await render(<Amount />)
      await focus(input())
      const carets: Array<Array<number | null>> = []

      for (const digit of '1234567') {
        await typeKeys(input(), digit)
        carets.push(selection(input()))
      }

      expect(carets).toEqual(
        prefixes('1234567').map((value, index) => at(afterDigit(money(A, value, 0), index + 1))),
      )
    })

    it('inserts a digit typed after the 2 of 1,234 and puts the caret after it', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 2))

      await typeKeys(input(), '5')

      expect(input().value).toBe(money(A, '12534', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '12534', 0), 3)))
    })

    it('sets the caret in the same task as the text', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 2))
      let observed: Array<string | number | null> = []

      await act(async () => {
        dispatchBeforeInput(input(), 'insertText', { data: '5' })
        observed = [input().value, input().selectionStart, input().selectionEnd]
      })

      const text = money(A, '12534', 0)
      expect(observed).toEqual([text, ...at(afterDigit(text, 3))])
    })

    it('brings the currency with the first digit and shows an empty text while empty', async () => {
      await render(<Amount />)
      await focus(input())
      expect(input().value).toBe('')

      await typeKeys(input(), '5')

      expect(input().value).toBe(money(A, '5', 0))
    })

    it('replaces an integer 0 with the next digit, and consumes a 0 typed before 12', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount />)
      await render(<Amount suffix="-b" rootProps={{ onValueChange, onValueInvalid }} />)
      await enter(input(), '05')
      expect(input().value).toBe(money(A, '5', 0))
      expect(hidden().value).toBe('5')
      await enter(input('-b'), '12')
      await select(input('-b'), afterDigit(input('-b').value, 1) - 1)

      await typeKeys(input('-b'), '0')

      expect(input('-b').value).toBe(money(A, '12', 0))
      expect(values(onValueChange)).toEqual(['1', '12'])
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('changes nothing for a letter, prevents its beforeinput and reports the text with it to onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueChange, onValueInvalid }} />)
      await enter(input(), '12')

      const prevented = await typeKeys(input(), 'a')

      expect(prevented).toEqual([true])
      expect(input().value).toBe(money(A, '12', 0))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe(`${money(A, '12', 0)}a`)
      expect(details(onValueInvalid).reason).toBe('input-change')
    })

    it("consumes a typed $ in Amount and ' in Franc without a change or a report", async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueChange, onValueInvalid }} />)
      await render(<Franc suffix="-franc" rootProps={{ onValueChange, onValueInvalid }} />)
      await enter(input(), '12$')
      expect(input().value).toBe(money(A, '12', 0))
      await enter(input('-franc'), '1234')

      await typeKeys(input('-franc'), "'")

      expect(input('-franc').value).toBe(money(SPECS.Franc, '1234', 0))
      expect(values(onValueChange)).toEqual([...prefixes('12'), ...prefixes('1234')])
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('replaces a selection over 234 of 1,234 with a typed 9', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1) + 1, afterDigit(input().value, 4))

      await typeKeys(input(), '9')

      expect(hidden().value).toBe('19')
      expect(input().value).toBe(money(A, '19', 0))
    })

    it('keeps every typed digit with the caret after it in Real and Euro', async () => {
      await render(<Real />)
      await render(<Euro suffix="-euro" />)
      const carets: Array<Array<number | null>> = []
      const euroCarets: Array<Array<number | null>> = []
      await focus(input())
      for (const digit of '1234') {
        await typeKeys(input(), digit)
        carets.push(selection(input()))
      }
      expect(input().value).toBe(money(SPECS.Real, '1234', 0))
      await focus(input('-euro'))

      for (const digit of '1234') {
        await typeKeys(input('-euro'), digit)
        euroCarets.push(selection(input('-euro')))
      }

      expect(input('-euro').value).toBe(money(SPECS.Euro, '1234', 0))
      expect(hidden().value).toBe('1234')
      expect(hidden('-euro').value).toBe('1234')
      expect(carets).toEqual(
        prefixes('1234').map((value, index) =>
          at(afterDigit(money(SPECS.Real, value, 0), index + 1)),
        ),
      )
      expect(euroCarets).toEqual(
        prefixes('1234').map((value, index) =>
          at(afterDigit(money(SPECS.Euro, value, 0), index + 1)),
        ),
      )
    })

    it('groups 1234567 in lakhs in Rupee, and reads ASCII and Arabic-Indic digits alike in Arabic', async () => {
      const arabic = money(SPECS.Arabic, '12', 0)
      await render(<Rupee />)
      await render(<Arabic suffix="-ascii" />)
      await render(<Arabic suffix="-indic" />)
      await enter(input(), '1234567')
      expect(input().value).toBe(money(SPECS.Rupee, '1234567', 0))
      await enter(input('-ascii'), '12')
      expect(input('-ascii').value).toBe(arabic)
      expect(selection(input('-ascii'))).toEqual(at(afterDigit(arabic, 2)))

      await enter(input('-indic'), '١٢')

      expect(arabic).toMatch(/[\u0660-\u0669]/)
      expect(hidden('-ascii').value).toBe('12')
      expect(hidden('-indic').value).toBe('12')
      expect(input('-indic').value).toBe(arabic)
      expect(selection(input('-indic'))).toEqual(at(afterDigit(arabic, 2)))
    })

    it('keeps 12345678901234567890.12 typed into Big exactly, with its text from Intl', async () => {
      const onValueChange = vi.fn()
      await render(<Big rootProps={{ onValueChange }} />)

      await enter(input(), BIG)

      expect(values(onValueChange).at(-1)).toBe(BIG)
      expect(hidden().value).toBe(BIG)
      expect(input().value).toBe(money(A, BIG, 2))
    })
  })

  describe('deletion', () => {
    it('removes the last digit of 1,234 with Backspace at the end, reason input-clear', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '1234')

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe(money(A, '123', 0))
      expect(values(onValueChange).at(-1)).toBe('123')
      expect(reasons(onValueChange).at(-1)).toBe('input-clear')
    })

    it('deletes the 1 with Backspace right after the group mark of 1,234, the caret before the 2', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1) + 1)

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe(money(A, '234', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '234', 0), 1) - 1))
    })

    it('deletes the 2 with Delete right before the group mark of 1,234', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1))

      await pressDelete(input(), 'Delete')

      expect(input().value).toBe(money(A, '134', 0))
      expect(hidden().value).toBe('134')
    })

    it('changes nothing for Backspace right after the currency and still prevents it', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12')
      await select(input(), afterDigit(input().value, 1) - 1)

      const prevented = await pressDelete(input(), 'Backspace')

      expect(prevented).toBe(true)
      expect(input().value).toBe(money(A, '12', 0))
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it('steps over the mark of 12.34 with Backspace after it and Delete before it, both prevented', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12.34')
      const text = input().value
      const mark = afterDigit(text, 2)
      const calls = onValueChange.mock.calls.length
      await select(input(), mark + 1)

      expect(await pressDelete(input(), 'Backspace')).toBe(true)
      expect(selection(input())).toEqual(at(mark))
      await select(input(), mark)
      expect(await pressDelete(input(), 'Delete')).toBe(true)

      expect(selection(input())).toEqual(at(mark + 1))
      expect(input().value).toBe(text)
      expect(onValueChange).toHaveBeenCalledTimes(calls)
    })

    it('removes the mark of 12. with Backspace and calls no onValueChange', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12.')
      expect(input().value).toBe(withMark(A, '12'))

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe(money(A, '12', 0))
      expect(values(onValueChange)).toEqual(['1', '12'])
    })

    it('empties the text and the value when Backspace removes the last digit', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '5')

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe('')
      expect(hidden().value).toBe('')
      expect(values(onValueChange).at(-1)).toBe(null)
      expect(reasons(onValueChange).at(-1)).toBe('input-clear')
    })

    it('shows 0.25 when Backspace removes the 1 of 1.25, the caret before the 0, and a 3 typed there replaces it', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '1.25')
      await select(input(), afterDigit(input().value, 1))

      await pressDelete(input(), 'Backspace')
      expect(input().value).toBe(money(A, '0.25', 2))
      expect(values(onValueChange).at(-1)).toBe('0.25')
      expect(selection(input())).toEqual(at(afterDigit(money(A, '0.25', 2), 1) - 1))
      await typeKeys(input(), '3')

      expect(input().value).toBe(money(A, '3.25', 2))
      expect(values(onValueChange).at(-1)).toBe('3.25')
    })

    it('removes the sign with Backspace right after −$, reason input-clear', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12-')
      expect(input().value).toBe(money(A, '-12', 0))
      await select(input(), afterDigit(input().value, 1) - 1)

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe(money(A, '12', 0))
      expect(values(onValueChange).at(-1)).toBe('12')
      expect(reasons(onValueChange).at(-1)).toBe('input-clear')
    })

    it('deletes a selection over 2.3 of 12.34 to 14, and a selection of only the currency removes nothing and collapses to its start', async () => {
      const onValueChange = vi.fn()
      await render(<Amount />)
      await render(<Amount suffix="-b" rootProps={{ onValueChange }} />)
      await enter(input(), '12.34')
      await select(input(), afterDigit(input().value, 1), afterDigit(input().value, 3))
      await pressDelete(input(), 'Backspace')
      expect(input().value).toBe(money(A, '14', 0))
      await enter(input('-b'), '12')
      const start = afterDigit(input('-b').value, 1) - 1
      await select(input('-b'), 0, start)

      await pressDelete(input('-b'), 'Backspace')

      expect(hidden().value).toBe('14')
      expect(input('-b').value).toBe(money(A, '12', 0))
      expect(selection(input('-b'))).toEqual(at(0))
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it('removes the fraction with deleteWordBackward at the end of 1,234.56, and the integer right after the mark', async () => {
      await render(<Amount />)
      await render(<Amount suffix="-b" />)
      await enter(input(), '1234.56')
      await edit(input(), 'deleteWordBackward')
      expect(input().value).toBe(withMark(A, '1234'))
      expect(hidden().value).toBe('1234')
      await enter(input('-b'), '1234.56')
      await select(input('-b'), afterDigit(input('-b').value, 4) + 1)

      await edit(input('-b'), 'deleteWordBackward')

      expect(input('-b').value).toBe(money(A, '0.56', 2))
      expect(hidden('-b').value).toBe('0.56')
    })

    it('removes every significant position before the caret with deleteSoftLineBackward', async () => {
      await render(<Amount />)
      await enter(input(), '1234.56-')
      expect(input().value).toBe(money(A, '-1234.56', 2))
      await select(input(), afterDigit(input().value, 4))

      await edit(input(), 'deleteSoftLineBackward')

      expect(input().value).toBe(money(A, '0.56', 2))
      expect(hidden().value).toBe('0.56')
    })
  })

  describe('decimal separator and android', () => {
    it.each([
      { name: ',', key: ',' },
      { name: '.', key: '.' },
      { name: '٫', key: '\u066b' },
      { name: '．', key: '\uff0e' },
    ])('types the mark with $name in Amount: 12, the key and 5 give 12.5', async ({ key }) => {
      await render(<Amount />)

      await enter(input(), `12${key}5`)

      expect(input().value).toBe(money(A, '12.5', 1))
      expect(hidden().value).toBe('12.5')
    })

    it('takes . and , alike as the mark in Euro', async () => {
      await render(<Euro />)
      await render(<Euro suffix="-comma" />)
      await enter(input(), '12.5')
      expect(input().value).toBe(money(SPECS.Euro, '12.5', 1))

      await enter(input('-comma'), '12,5')

      expect(input('-comma').value).toBe(money(SPECS.Euro, '12.5', 1))
    })

    it('shows 0 and the mark for . on an empty field with no value and no onValueChange, and a 5 after it gives 0.5', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)

      await enter(input(), '.')
      expect(input().value).toBe(withMark(A, '0'))
      expect(hidden().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      await typeKeys(input(), '5')

      expect(values(onValueChange)).toEqual(['0.5'])
    })

    it('moves a caret before the mark to after it for a second decimal key, leaves a caret in the fraction, and reports nothing', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueChange, onValueInvalid }} />)
      await enter(input(), '12.34')
      const text = input().value
      const calls = onValueChange.mock.calls.length
      await select(input(), afterDigit(text, 1))

      await typeKeys(input(), '.')
      expect(selection(input())).toEqual(at(afterDigit(text, 2) + 1))
      await select(input(), afterDigit(text, 3))
      await typeKeys(input(), '.')

      expect(selection(input())).toEqual(at(afterDigit(text, 3)))
      expect(input().value).toBe(text)
      expect(onValueChange).toHaveBeenCalledTimes(calls)
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('rejects a mark after the 1 of 1234 (three fraction digits) and takes it after the 2', async () => {
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueInvalid }} />)
      await render(<Amount suffix="-b" />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1))
      expect(await typeKeys(input(), '.')).toEqual([true])
      expect(input().value).toBe(money(A, '1234', 0))
      await enter(input('-b'), '1234')
      await select(input('-b'), afterDigit(input('-b').value, 2))

      await typeKeys(input('-b'), '.')

      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(input('-b').value).toBe(money(A, '12.34', 2))
      expect(hidden('-b').value).toBe('12.34')
    })

    it('rejects the decimal key in Yen with onValueInvalid', async () => {
      const onValueInvalid = vi.fn()
      await render(<Yen rootProps={{ onValueInvalid }} />)
      await enter(input(), '12')

      const prevented = await typeKeys(input(), '.')

      expect(prevented).toEqual([true])
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(input().value).toBe(money(SPECS.Yen, '12', 0))
    })

    it('rejects a third fraction digit in Amount without rounding, while Dinar takes a third and rejects a fourth', async () => {
      const onValueInvalid = vi.fn()
      const onDinarInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueInvalid }} />)
      await render(<Dinar suffix="-dinar" rootProps={{ onValueInvalid: onDinarInvalid }} />)

      await enter(input(), '12.345')
      await enter(input('-dinar'), '12.3456')

      expect(hidden().value).toBe('12.34')
      expect(input().value).toBe(money(A, '12.34', 2))
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(hidden('-dinar').value).toBe('12.345')
      expect(onDinarInvalid).toHaveBeenCalledTimes(1)
    })

    it('sets no composition flag on Android: each input is read at once', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('5')

      expect(values(onValueChange)).toEqual(['5'])
      expect(input().value).toBe(money(A, '5', 0))
    })

    it('writes the controller’s text back when the keyboard deletes again after a prevented deleteContentBackward', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '1234')

      expect(await beforeInput(input(), 'deleteContentBackward')).toBe(true)
      expect(input().value).toBe(money(A, '123', 0))
      await inputOnly(input(), money(A, '12', 0), 'deleteContentBackward')

      expect(input().value).toBe(money(A, '123', 0))
      expect(selection(input())).toEqual(atEnd(input()))
      expect(values(onValueChange)).toEqual([...prefixes('1234'), '123'])
    })

    it('reads a prevented insertText the keyboard applied anyway in the component’s format, with one onValueChange, and ignores a 229 keydown', async () => {
      platformState.android = true
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '1234')

      expect(await beforeInput(input(), 'insertText', { data: '5' })).toBe(true)
      expect(input().value).toBe(money(A, '12345', 0))
      await inputOnly(input(), `${money(A, '1234', 0)}5`, 'insertText', { data: '5' })
      expect(input().value).toBe(money(A, '12345', 0))
      expect(hidden().value).toBe('12345')
      await keyDown(input(), { key: 'Unidentified', keyCode: 229 })

      expect(input().value).toBe(money(A, '12345', 0))
      expect(values(onValueChange)).toEqual([...prefixes('1234'), '12345'])
    })
  })

  describe('paste and drop', () => {
    it('gives 1234.56 for 1.234,56 pasted into the empty Amount, reason input-paste, with no onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())

      await paste(input(), '1.234,56')

      expect(values(onValueChange)).toEqual(['1234.56'])
      expect(reasons(onValueChange)).toEqual(['input-paste'])
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('gives 1234.56 for 1,234.56 pasted into Euro', async () => {
      await render(<Euro />)
      await focus(input())

      await paste(input(), '1,234.56')

      expect(hidden().value).toBe('1234.56')
    })

    it.each([
      { name: '$1,234.56', text: '$1,234.56', value: '1234.56' },
      { name: '1 234,56 €', text: '1 234,56 €', value: '1234.56' },
      { name: "CHF 1'234.56", text: "CHF 1'234.56", value: '1234.56' },
      { name: '-R$ 1.234,56', text: '-R$ 1.234,56', value: '-1234.56' },
    ])('gives $value for $name pasted into Amount', async ({ text, value }) => {
      await render(<Amount />)
      await focus(input())

      await paste(input(), text)

      expect(hidden().value).toBe(value)
    })

    it('reads a pasted 1.234 as 1234 in Amount and as 1.234 in Dinar', async () => {
      await render(<Amount />)
      await render(<Dinar suffix="-dinar" />)
      await focus(input())
      await paste(input(), '1.234')
      await focus(input('-dinar'))

      await paste(input('-dinar'), '1.234')

      expect(hidden().value).toBe('1234')
      expect(hidden('-dinar').value).toBe('1.234')
    })

    it('rejects 12.50 pasted into Yen whole with onValueInvalid reason input-paste, and takes 401.00 as 401', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Yen rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())

      await paste(input(), '12.50')
      expect(input().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(details(onValueInvalid).reason).toBe('input-paste')
      await paste(input(), '401.00')

      expect(hidden().value).toBe('401')
    })

    it.each([
      { name: '1.2.3', text: '1.2.3' },
      { name: 'abc', text: 'abc' },
    ])(
      'rejects a pasted $name with onValueInvalid and keeps the text and the value',
      async ({ text }) => {
        const onValueInvalid = vi.fn()
        await render(<Amount rootProps={{ onValueInvalid }} />)
        await enter(input(), '12')

        await paste(input(), text)

        expect(onValueInvalid).toHaveBeenCalledTimes(1)
        expect(input().value).toBe(money(A, '12', 0))
        expect(hidden().value).toBe('12')
      },
    )

    it('inserts 56 pasted after the 2 of 1,234 as typed digits, the caret after the 6', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 2))

      await paste(input(), '56')

      expect(input().value).toBe(money(A, '125634', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '125634', 0), 4)))
    })

    it('replaces the whole value with a pasted 1,000.00 whatever the caret', async () => {
      await render(<Amount />)
      await enter(input(), '99')
      await select(input(), afterDigit(input().value, 1))

      await paste(input(), '1,000.00')

      expect(hidden().value).toBe('1000')
      expect(input().value).toBe(money(A, '1000'))
    })

    it('reads a pasted ١٬٢٣٤٫٥ as 1234.5', async () => {
      await render(<Amount />)
      await focus(input())

      await paste(input(), '١٬٢٣٤٫٥')

      expect(hidden().value).toBe('1234.5')
    })

    it('takes a drop of 1,000 as 1000 with reason input-change, reading dataTransfer when data is null', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)

      await edit(input(), 'insertFromDrop', { data: null, dataTransfer: transferOf('1,000') })

      expect(values(onValueChange)).toEqual(['1000'])
      expect(reasons(onValueChange)).toEqual(['input-change'])
    })
  })

  describe('IME', () => {
    it('calls no onValueChange and keeps data-filled during a composition while the Input shows the composing text', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await focus(input())
      expect(root()).not.toHaveAttribute('data-filled')
      const session = composition(input())

      await session.start()
      await session.update('5')

      expect(input().value).toBe('5')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-filled')
    })

    it('gives 123 for a compositionend with data １２３', async () => {
      await render(<Amount />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('１２３')
      await session.end('１２３')

      expect(hidden().value).toBe('123')
      expect(input().value).toBe(money(A, '123', 0))
    })

    it('inserts one digit when input.value accumulates 333 while data is 3', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('3')
      await inputOnly(input(), '333', 'insertCompositionText', { data: '3', isComposing: true })
      await session.end('3')

      expect(values(onValueChange)).toEqual(['3'])
      expect(input().value).toBe(money(A, '3', 0))
    })

    it('types the mark for a composed ．', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12')
      const session = composition(input())

      await session.start()
      await session.update('．')
      await session.end('．')

      expect(input().value).toBe(withMark(A, '12'))
      expect(values(onValueChange)).toEqual(['1', '12'])
    })

    it('rejects letters composed into Amount at compositionend with onValueInvalid', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueChange, onValueInvalid }} />)
      await focus(input())
      const session = composition(input())

      await session.start()
      await session.update('ab')
      expect(onValueInvalid).not.toHaveBeenCalled()
      await session.end('ab')

      expect(input().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe('ab')
    })

    it('inserts at the caret saved at compositionstart in the middle of the value', async () => {
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 2))
      const session = composition(input())

      await session.start()
      await session.update('9')
      await session.end('9')

      expect(hidden().value).toBe('12934')
      expect(input().value).toBe(money(A, '12934', 0))
    })

    it('does not prevent the insertCompositionText beforeinput, and writes back the saved text and selection for an empty compositionend', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12')
      const text = input().value
      const session = composition(input())

      await session.start()
      expect(await session.update('x', { cancelable: true })).toBe(false)
      expect(input().value).toBe(`${text}x`)
      await session.end('')

      expect(input().value).toBe(text)
      expect(selection(input())).toEqual(at(text.length))
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })
  })

  describe('autofill', () => {
    it('reads 401.00 set in Price by an input with no beforeinput and no inputType as 401, the caret at the end', async () => {
      const onValueChange = vi.fn()
      await render(<Price rootProps={{ onValueChange }} />)

      await inputOnly(input(), '401.00')

      expect(values(onValueChange)).toEqual(['401'])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(selection(input())).toEqual(atEnd(input()))
    })

    it('reads 1,234.56 set by an insertReplacementText input with no beforeinput as 1234.56', async () => {
      await render(<Price />)

      await inputOnly(input(), '1,234.56', 'insertReplacementText', { data: '1,234.56' })

      expect(hidden().value).toBe('1234.56')
    })

    it('reads 401.00 autofilled into Euro as 401, a foreign amount and not a group', async () => {
      await render(<Euro />)

      await inputOnly(input(), '401.00')

      expect(hidden().value).toBe('401')
    })

    it('writes the previous text back for an autofilled abc and calls onValueInvalid with abc', async () => {
      const onValueInvalid = vi.fn()
      await render(<Price rootProps={{ defaultValue: '12', onValueInvalid }} />)
      const before = input().value

      await inputOnly(input(), 'abc')

      expect(input().value).toBe(before)
      expect(hidden().value).toBe('12')
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(onValueInvalid.mock.calls[0][0]).toBe('abc')
    })

    it('puts the value in the hidden input and FormData after each autofill', async () => {
      await render(<InForm />)

      await inputOnly(input(), '401.00')
      expect(hidden().value).toBe('401')
      expect(entries(form())).toEqual([['price', '401']])
      await inputOnly(input(), '1,234.56', 'insertReplacementText', { data: '1,234.56' })

      expect(hidden().value).toBe('1234.56')
      expect(entries(form())).toEqual([['price', '1234.56']])
    })
  })

  describe('undo and redo', () => {
    it('restores the value and the caret with Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y', async () => {
      await render(<Amount />)
      await enter(input(), '123')
      await select(input(), afterDigit(input().value, 1))
      await typeKeys(input(), '9')
      expect(hidden().value).toBe('1923')
      expect(input().value).toBe(money(A, '1923', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '1923', 0), 2)))

      expect(await keyDown(input(), undoKeys(false))).toBe(true)
      expect(hidden().value).toBe('123')
      expect(input().value).toBe(money(A, '123', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '123', 0), 1)))
      expect(await keyDown(input(), redoKeys(false))).toBe(true)
      expect(hidden().value).toBe('1923')
      expect(selection(input())).toEqual(at(afterDigit(money(A, '1923', 0), 2)))
      await keyDown(input(), undoKeys(false))
      expect(hidden().value).toBe('123')
      expect(await keyDown(input(), { key: 'y', code: 'KeyY', ctrlKey: true })).toBe(true)

      expect(hidden().value).toBe('1923')
      expect(input().value).toBe(money(A, '1923', 0))
    })

    it('undoes and redoes on historyUndo and historyRedo beforeinput and prevents them', async () => {
      await render(<Amount />)
      await enter(input(), '123')
      await select(input(), afterDigit(input().value, 1))
      await typeKeys(input(), '9')

      expect(await beforeInput(input(), 'historyUndo')).toBe(true)
      expect(input().value).toBe(money(A, '123', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '123', 0), 1)))
      expect(await beforeInput(input(), 'historyRedo')).toBe(true)

      expect(input().value).toBe(money(A, '1923', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '1923', 0), 2)))
    })

    it('undoes for code KeyZ with key я, with Meta+Z and not Ctrl+Z on Apple platforms, and the reverse elsewhere', async () => {
      await render(<Amount />)
      await enter(input(), '123')

      expect(await keyDown(input(), { key: 'я', code: 'KeyZ', ctrlKey: true })).toBe(true)
      expect(input().value).toBe(money(A, '12', 0))
      platformState.apple = true
      expect(await keyDown(input(), undoKeys(false))).toBe(false)
      expect(input().value).toBe(money(A, '12', 0))
      expect(await keyDown(input(), undoKeys(true))).toBe(true)
      expect(input().value).toBe(money(A, '1', 0))
      platformState.apple = false
      expect(await keyDown(input(), undoKeys(true))).toBe(false)
      expect(input().value).toBe(money(A, '1', 0))
      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(input().value).toBe('')
    })

    it('restores the sign and the caret on undo of a sign toggle, and the text before a paste on its undo', async () => {
      await render(<Amount />)
      await render(<Amount suffix="-paste" />)
      await enter(input(), '12')
      await select(input(), afterDigit(input().value, 1))
      await typeKeys(input(), '-')
      expect(input().value).toBe(money(A, '-12', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '-12', 0), 1)))

      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe(money(A, '12', 0))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '12', 0), 1)))
      await enter(input('-paste'), '12')
      await paste(input('-paste'), '1,000.00')
      expect(hidden('-paste').value).toBe('1000')
      await keyDown(input('-paste'), undoKeys(false))

      expect(input('-paste').value).toBe(money(A, '12', 0))
      expect(hidden('-paste').value).toBe('12')
    })

    it('keeps 100 entries over 101 edits, and prevents an undo with nothing left to undo without a change', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await editPastUndoLimit()
      expect(onValueChange).toHaveBeenCalledTimes(101)
      expect(hidden().value).toBe('5')

      for (let index = 0; index < 99; index += 1) {
        await keyDown(input(), undoKeys(false))
      }
      expect(hidden().value).toBe('')
      await keyDown(input(), undoKeys(false))
      expect(hidden().value).toBe('5')
      expect(onValueChange).toHaveBeenCalledTimes(201)
      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(hidden().value).toBe('5')
      expect(onValueChange).toHaveBeenCalledTimes(201)
    })

    it('undoes and redoes the same edit again after the app ignored it', async () => {
      const { setProps } = await render(<Controlled />)
      await enter(input(), '123')

      await setProps({ frozen: true })
      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe(money(A, '123', 0))
      await setProps({ frozen: false })
      await keyDown(input(), undoKeys(false))
      expect(input().value).toBe(money(A, '12', 0))

      await setProps({ frozen: true })
      await keyDown(input(), redoKeys(false))
      expect(input().value).toBe(money(A, '12', 0))
      await setProps({ frozen: false })
      await keyDown(input(), redoKeys(false))
      expect(input().value).toBe(money(A, '123', 0))
    })

    it('reports undo with reason input-change; a cancel keeps the value and the history position', async () => {
      let refuse = false
      const onValueChange = vi.fn((_value: string | null, eventDetails: any) => {
        if (refuse) {
          eventDetails.cancel()
        }
      })
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '123')
      refuse = true

      await keyDown(input(), undoKeys(false))
      expect(values(onValueChange).at(-1)).toBe('12')
      expect(details(onValueChange).reason).toBe('input-change')
      expect(input().value).toBe(money(A, '123', 0))
      expect(hidden().value).toBe('123')
      refuse = false
      await keyDown(input(), undoKeys(false))

      expect(input().value).toBe(money(A, '12', 0))
    })

    it.each([
      {
        name: 'a value from outside',
        fixture: () => <Controlled next="1234.5" />,
        async run() {
          await clickWithoutFocus(byTestId('set-value'))
          await settle()
        },
      },
      {
        name: 'a form reset',
        fixture: () => <InForm rootProps={{ defaultValue: null }} />,
        async run() {
          await resetForm(form())
        },
      },
      {
        name: 'a currency change',
        fixture: () => <Switch />,
        async run() {
          await choose('currency', 'EUR')
        },
      },
    ])('clears the history after $name', async ({ fixture, run }) => {
      await render(fixture())
      await enter(input(), '5')
      expect(input().value).toBe(money(A, '5', 0))
      await run()
      const text = input().value
      expect(text).not.toBe(money(A, '5', 0))

      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(input().value).toBe(text)
    })
  })

  describe('fixedDecimalEntry', () => {
    it('shows 0.01, 0.10, 1.02 and 10.25 for 1, 0, 2 and 5 typed in Fixed, the caret at the end each time', async () => {
      const onValueChange = vi.fn()
      await render(<Fixed rootProps={{ onValueChange }} />)
      await focus(input())
      const seen: Array<[string, Array<number | null>]> = []

      for (const digit of '1025') {
        await typeKeys(input(), digit)
        seen.push([input().value, selection(input())])
      }

      expect(values(onValueChange)).toEqual(['0.01', '0.1', '1.02', '10.25'])
      expect(seen).toEqual(
        ['0.01', '0.10', '1.02', '10.25'].map((value) => {
          const text = money(A, value, 2)
          return [text, at(text.length)]
        }),
      )
    })

    it('consumes the decimal key in Fixed', async () => {
      const onValueChange = vi.fn()
      const onValueInvalid = vi.fn()
      await render(<Fixed rootProps={{ onValueChange, onValueInvalid }} />)
      await enter(input(), '1025')

      await typeKeys(input(), '.')

      expect(input().value).toBe(money(A, '10.25', 2))
      expect(onValueChange).toHaveBeenCalledTimes(4)
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('gives 1.02 for Backspace at the end of 10.25 in Fixed', async () => {
      const onValueChange = vi.fn()
      await render(<Fixed rootProps={{ onValueChange }} />)
      await enter(input(), '1025')

      await pressDelete(input(), 'Backspace')

      expect(input().value).toBe(money(A, '1.02', 2))
      expect(values(onValueChange).at(-1)).toBe('1.02')
    })

    it('inserts a 5 typed after the 1 of 10.25 at that digit position, the caret after it', async () => {
      await render(<Fixed />)
      await enter(input(), '1025')
      await select(input(), afterDigit(input().value, 1))

      await typeKeys(input(), '5')

      expect(input().value).toBe(money(A, '150.25', 2))
      expect(selection(input())).toEqual(at(afterDigit(money(A, '150.25', 2), 2)))
    })

    it('parses pastes as amounts in Fixed, and a 0 typed into the empty field gives 0', async () => {
      await render(<Fixed />)
      await render(<Fixed suffix="-half" />)
      await render(<Fixed suffix="-zero" />)
      await focus(input())
      await paste(input(), '12')
      await focus(input('-half'))
      await paste(input('-half'), '12.5')

      await enter(input('-zero'), '0')

      expect(hidden().value).toBe('12')
      expect(input().value).toBe(money(A, '12', 2))
      expect(hidden('-half').value).toBe('12.5')
      expect(hidden('-zero').value).toBe('0')
      expect(input('-zero').value).toBe(money(A, '0', 2))
    })

    it('types JPY as without the prop', async () => {
      const yen = { currency: 'JPY', locale: 'en-US' }
      await render(<Fixed spec={yen} />)
      await render(<Amount suffix="-plain" spec={yen} />)

      await enter(input(), '12')
      await enter(input('-plain'), '12')

      expect(hidden().value).toBe('12')
      expect(input().value).toBe(input('-plain').value)
      expect(input().value).toBe(money(yen, '12'))
    })
  })

  describe('currency change and rounding', () => {
    it('shows 12.5 in EUR after USD with no onValueChange', async () => {
      const onValueChange = vi.fn()
      await render(<Switch rootProps={{ defaultValue: '12.5', onValueChange }} />)

      await choose('currency', 'EUR')

      expect(input().value).toBe(money({ currency: 'EUR', locale: 'en-US' }, '12.5'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports 12.5 once as 13 with reason none from USD to JPY, and the text and the hidden input show 13', async () => {
      const onValueChange = vi.fn()
      await render(<Switch rootProps={{ defaultValue: '12.5', onValueChange }} />)

      await choose('currency', 'JPY')
      await settle()

      expect(values(onValueChange)).toEqual(['13'])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(input().value).toBe(money({ currency: 'JPY', locale: 'en-US' }, '13'))
      expect(hidden().value).toBe('13')
    })

    it("rounds 2.5 to 2 for JPY with roundingMode 'halfEven'", async () => {
      const onValueChange = vi.fn()
      await render(
        <Switch
          format={{ roundingMode: 'halfEven' }}
          rootProps={{ defaultValue: '2.5', onValueChange }}
        />,
      )

      await choose('currency', 'JPY')
      await settle()

      expect(values(onValueChange)).toEqual(['2'])
      expect(hidden().value).toBe('2')
    })

    it('reports nothing for 13 from JPY to KWD and shows three fraction digits', async () => {
      const onValueChange = vi.fn()
      await render(<Switch rootProps={{ defaultValue: '13', onValueChange }} />)
      await choose('currency', 'JPY')
      await settle()

      await choose('currency', 'KWD')
      await settle()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(input().value).toBe(money({ currency: 'KWD', locale: 'en-US' }, '13'))
    })

    it('keeps a focused caret at its significant position across a currency change', async () => {
      await render(<Switch rootProps={{ defaultValue: '1234.5' }} />)
      await focus(input())
      await select(input(), afterDigit(input().value, 2))

      await choose('currency', 'KWD')

      expect(input()).toHaveFocus()
      expect(input().value).toContain('KWD')
      expect(selection(input())).toEqual(at(afterDigit(input().value, 2)))
    })

    it('reports an outside 12.345 once as 12.35 with reason none and not again over three renders', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled next="12.345" frozen onValueChange={onValueChange} />)
      await clickWithoutFocus(byTestId('set-value'))
      await settle()
      expect(values(onValueChange)).toEqual(['12.35'])
      expect(reasons(onValueChange)).toEqual(['none'])

      for (let index = 0; index < 3; index += 1) {
        await clickWithoutFocus(byTestId('rerender'))
        await settle()
      }

      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('accepts four typed fraction digits with maximumFractionDigits 4, and pads nothing on blur with minimumFractionDigits 0', async () => {
      const unpadded = { ...A, format: { minimumFractionDigits: 0 } }
      await render(<Amount spec={{ ...A, format: { maximumFractionDigits: 4 } }} />)
      await render(<Amount suffix="-unpadded" spec={unpadded} />)
      await enter(input(), '1.2345')

      await enter(input('-unpadded'), '12')
      await blur(input('-unpadded'))

      expect(hidden().value).toBe('1.2345')
      expect(input('-unpadded').value).toBe(money(unpadded, '12'))
      expect(input('-unpadded').value).toBe(money(A, '12', 0))
    })

    it('keeps the value for a locale change from en-US to de-DE, shows it the German way and reports nothing', async () => {
      const onValueChange = vi.fn()
      await render(<Switch rootProps={{ defaultValue: '12.5', onValueChange }} />)

      await choose('locale', 'de-DE')

      expect(input().value).toBe(money({ currency: 'USD', locale: 'de-DE' }, '12.5'))
      expect(hidden().value).toBe('12.5')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('negative and accounting', () => {
    it('toggles the sign with - after 12 in Amount, the caret still after the 2', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await enter(input(), '12')

      await typeKeys(input(), '-')
      expect(input().value).toBe(money(A, '-12', 0))
      expect(values(onValueChange).at(-1)).toBe('-12')
      expect(selection(input())).toEqual(at(afterDigit(money(A, '-12', 0), 2)))
      await typeKeys(input(), '-')

      expect(input().value).toBe(money(A, '12', 0))
      expect(values(onValueChange).at(-1)).toBe('12')
    })

    it.each([
      { name: '−', key: '\u2212' },
      { name: '–', key: '\u2013' },
      { name: '－', key: '\uff0d' },
    ])(
      'toggles the sign with $name as with -, and + makes the amount positive',
      async ({ key }) => {
        await render(<Amount />)
        await enter(input(), '12')

        await typeKeys(input(), key)
        expect(hidden().value).toBe('-12')
        await typeKeys(input(), key)
        expect(hidden().value).toBe('12')
        await typeKeys(input(), key)
        expect(hidden().value).toBe('-12')
        await typeKeys(input(), '+')

        expect(hidden().value).toBe('12')
        expect(input().value).toBe(money(A, '12', 0))
      },
    )

    it.each([
      { name: 'Amount', Fixture: Amount, spec: SPECS.Amount },
      { name: 'Euro', Fixture: Euro, spec: SPECS.Euro },
      { name: 'Franc', Fixture: Franc, spec: SPECS.Franc },
      { name: 'Guilder', Fixture: Guilder, spec: SPECS.Guilder },
    ])(
      'writes U+2212 and never U+002D for a negative amount in $name',
      async ({ Fixture, spec }) => {
        await render(<Fixture rootProps={{ defaultValue: '-1234.5' }} />)

        expect(input().value).toBe(money(spec, '-1234.5'))
        expect(input().value).toContain(MINUS)
        expect(input().value).not.toContain('-')
      },
    )

    it('shows − alone for - on an empty field with no value and no onValueChange, and a 5 after it gives -5', async () => {
      const onValueChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)

      await enter(input(), '-')
      expect(input().value).toBe(MINUS)
      expect(hidden().value).toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      await typeKeys(input(), '5')

      expect(values(onValueChange)).toEqual(['-5'])
      expect(input().value).toBe(money(A, '-5', 0))
    })

    it('rejects a minus key in Price with onValueInvalid', async () => {
      const onValueInvalid = vi.fn()
      await render(<Price rootProps={{ onValueInvalid }} />)
      await enter(input(), '12')

      const prevented = await typeKeys(input(), '-')

      expect(prevented).toEqual([true])
      expect(onValueInvalid).toHaveBeenCalledTimes(1)
      expect(input().value).toBe(money(P, '12', 0))
    })

    it('empties a lone − on blur and turns −$0 into the padded 0 with value 0', async () => {
      await render(<Amount />)
      await render(<Amount suffix="-zero" />)
      await enter(input(), '-')
      await blur(input())
      await enter(input('-zero'), '-0')
      expect(input('-zero').value).toBe(money(A, '-0', 0))

      await blur(input('-zero'))

      expect(input().value).toBe('')
      expect(input('-zero').value).toBe(money(A, '0'))
      expect(hidden('-zero').value).toBe('0')
    })

    it('shows the accounting form unfocused and the minus form focused in Accounting, with no onValueChange on focus or blur', async () => {
      const onValueChange = vi.fn()
      await render(<Accounting rootProps={{ defaultValue: '-1234.5', onValueChange }} />)
      expect(input().value).toBe(money(ACCOUNTING, '-1234.5'))
      expect(input().value).toContain('(')

      await focus(input())
      expect(input().value).toBe(money(A, '-1234.5'))
      await blur(input())

      expect(input().value).toBe(money(ACCOUNTING, '-1234.5'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('toggles the sign with ( and consumes ) in Accounting, and rejects both in Amount', async () => {
      const onValueInvalid = vi.fn()
      const onAmountInvalid = vi.fn()
      await render(<Accounting rootProps={{ onValueInvalid }} />)
      await render(<Amount suffix="-amount" rootProps={{ onValueInvalid: onAmountInvalid }} />)
      await enter(input(), '12(')
      expect(hidden().value).toBe('-12')
      await typeKeys(input(), ')')
      await focus(input('-amount'))

      const prevented = await typeKeys(input('-amount'), '12()')

      expect(hidden().value).toBe('-12')
      expect(onValueInvalid).not.toHaveBeenCalled()
      expect(hidden('-amount').value).toBe('12')
      expect(prevented).toEqual([true, true, true, true])
      expect(onAmountInvalid).toHaveBeenCalledTimes(2)
    })

    it("shows Intl's minus form unfocused for Euro with currencySign 'accounting'", async () => {
      const spec = { ...SPECS.Euro, format: { currencySign: 'accounting' } }
      await render(<Euro spec={spec} rootProps={{ defaultValue: '-1234.5' }} />)

      expect(input().value).toBe(money(spec, '-1234.5'))
      expect(input().value).toContain(MINUS)
      expect(input().value).not.toContain('(')
    })

    it('sets data-negative on the Root and the Input below zero, not for a lone − or −0', async () => {
      await render(<Amount rootProps={{ defaultValue: '-12' }} />)
      await render(<Amount suffix="-pending" />)
      await render(<Amount suffix="-zero" />)
      await enter(input('-pending'), '-')
      expect(input('-pending').value).toBe(MINUS)
      expect(root('-pending')).not.toHaveAttribute('data-negative')
      expect(input('-pending')).not.toHaveAttribute('data-negative')

      await enter(input('-zero'), '-0')

      expect(root()).toHaveAttribute('data-negative')
      expect(input()).toHaveAttribute('data-negative')
      expect(input('-zero').value).toBe(money(A, '-0', 0))
      expect(root('-zero')).not.toHaveAttribute('data-negative')
      expect(input('-zero')).not.toHaveAttribute('data-negative')
    })
  })

  describe('controlled and events', () => {
    it('calls onValueChange once per edit with formattedValue, and cancel() leaves the text, the caret and the hidden input', async () => {
      const onValueChange = vi.fn()
      let refuse = false
      const onRefused = vi.fn((_value: string | null, eventDetails: any) => {
        if (refuse) {
          eventDetails.cancel()
        }
      })
      await render(<Amount rootProps={{ onValueChange }} />)
      await render(<Amount suffix="-cancel" rootProps={{ onValueChange: onRefused }} />)
      await enter(input(), '12')
      await pressDelete(input(), 'Backspace')
      await enter(input('-cancel'), '12')
      refuse = true

      const prevented = await typeKeys(input('-cancel'), '3')

      expect(values(onValueChange)).toEqual(['1', '12', '1'])
      expect(formatted(onValueChange)).toEqual(['1', '12', '1'].map((value) => money(A, value, 0)))
      expect(prevented).toEqual([true])
      expect(onRefused).toHaveBeenCalledTimes(3)
      expect(input('-cancel').value).toBe(money(A, '12', 0))
      expect(selection(input('-cancel'))).toEqual(at(afterDigit(money(A, '12', 0), 2)))
      expect(hidden('-cancel').value).toBe('12')
    })

    it('keeps the text and the caret when the controlled setter is never called', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled initial="12" frozen onValueChange={onValueChange} />)
      await focus(input())
      const text = input().value
      await select(input(), afterDigit(text, 1))

      await typeKeys(input(), '9')
      await settle()

      expect(values(onValueChange)).toEqual(['192'])
      expect(input().value).toBe(text)
      expect(selection(input())).toEqual(at(afterDigit(text, 1)))
    })

    it('writes an outside value with no onValueChange and the caret at the end of the focused Input', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled next="1234.5" onValueChange={onValueChange} />)
      await focus(input())

      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(input()).toHaveFocus()
      expect(input().value).toContain(money(A, '1234.5', 1))
      expect(hidden().value).toBe('1234.5')
      expect(selection(input())).toEqual(atEnd(input()))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: "' 12.50 '", next: ' 12.50 ', value: '12.5' },
      { name: "'1e3'", next: '1e3', value: '1000' },
      { name: "'-0'", next: '-0', value: '0' },
    ])('reports an outside $name once with reason none as $value', async ({ next, value }) => {
      const onValueChange = vi.fn()
      await render(<Controlled next={next} onValueChange={onValueChange} />)

      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(values(onValueChange)).toEqual([value])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(hidden().value).toBe(value)
    })

    it('does not report the same outside value again over three renders', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled next=" 12.50 " frozen onValueChange={onValueChange} />)
      await clickWithoutFocus(byTestId('set-value'))
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)

      for (let index = 0; index < 3; index += 1) {
        await clickWithoutFocus(byTestId('rerender'))
        await settle()
      }

      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('dispatches no synthetic input or change event on the Input', async () => {
      await render(<Controlled next="1234.5" />)
      const seen: string[] = []
      const record = (event: Event) => seen.push(event.type)
      input().addEventListener('input', record)
      input().addEventListener('change', record)

      await enter(input(), '12')
      await pressDelete(input(), 'Backspace')
      await paste(input(), '3')
      await keyDown(input(), undoKeys(false))
      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(hidden().value).toBe('1234.5')
      expect(seen).toEqual([])
    })

    it('calls no onValueChange for text-only edits: the mark typed last, a pending sign, padding on blur', async () => {
      const onValueChange = vi.fn()
      const onSignChange = vi.fn()
      await render(<Amount rootProps={{ onValueChange }} />)
      await render(<Amount suffix="-sign" rootProps={{ onValueChange: onSignChange }} />)
      await enter(input(), '12')
      await typeKeys(input(), '.')
      expect(input().value).toBe(withMark(A, '12'))
      await blur(input())
      expect(input().value).toBe(money(A, '12'))

      await enter(input('-sign'), '-')

      expect(input('-sign').value).toBe(MINUS)
      expect(values(onValueChange)).toEqual(['1', '12'])
      expect(onSignChange).not.toHaveBeenCalled()
    })

    it('calls onValueCommitted once on blur after an edit, with input-clear for null, and not for a blur with no edit or after an outside value', async () => {
      const onValueCommitted = vi.fn()
      const onOutsideCommitted = vi.fn()
      await render(<Amount rootProps={{ onValueCommitted }} />)
      await render(
        <Controlled
          suffix="-outside"
          next="12.5"
          rootProps={{ onValueCommitted: onOutsideCommitted }}
        />,
      )
      await enter(input(), '12')
      await blur(input())
      expect(values(onValueCommitted)).toEqual(['12'])
      expect(reasons(onValueCommitted)).toEqual(['input-blur'])
      await focus(input())
      await blur(input())
      expect(onValueCommitted).toHaveBeenCalledTimes(1)
      await focus(input())
      await selectAll(input())
      await pressDelete(input(), 'Backspace')
      await blur(input())
      expect(values(onValueCommitted)).toEqual(['12', null])
      expect(reasons(onValueCommitted)).toEqual(['input-blur', 'input-clear'])

      await clickWithoutFocus(byTestId('set-value'))
      await settle()
      expect(hidden('-outside').value).toBe('12.5')
      await focus(input('-outside'))
      await blur(input('-outside'))

      expect(onOutsideCommitted).not.toHaveBeenCalled()
    })

    it('calls no onValueInvalid for consumed keys or deletions', async () => {
      const onValueInvalid = vi.fn()
      await render(<Amount rootProps={{ onValueInvalid }} />)

      await enter(input(), '12$..')
      for (let index = 0; index < 4; index += 1) {
        await pressDelete(input(), 'Backspace')
      }

      expect(input().value).toBe('')
      expect(onValueInvalid).not.toHaveBeenCalled()
    })

    it('shows an outside 12345678901234567890.12 exactly', async () => {
      await render(<Controlled next={BIG} />)

      await clickWithoutFocus(byTestId('set-value'))
      await settle()

      expect(input().value).toBe(money(A, BIG))
      expect(hidden().value).toBe(BIG)
    })
  })

  describe('min and max', () => {
    it('makes Range submitted with 0.5 rangeUnderflow with its Field.Error, data-invalid and aria-invalid', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Range rootProps={{ defaultValue: '0.5' }} formProps={{ onFormSubmit }} />,
      )

      await user.click(byTestId('submit'))

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(hidden().validity.rangeUnderflow).toBe(true)
      expect(byTestId('error-under')).toHaveTextContent('Enter at least $1.00')
      expect(root()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
    })

    it('makes Range submitted with 5000.01 rangeOverflow with its Field.Error', async () => {
      const { user } = await render(<Range rootProps={{ defaultValue: '5000.01' }} />)

      await user.click(byTestId('submit'))

      expect(hidden().validity.rangeOverflow).toBe(true)
      expect(byTestId('error-over')).toHaveTextContent('Enter at most $5,000.00')
    })

    it('keeps a typed 6000 past max on blur and reports no clamped value', async () => {
      const onValueChange = vi.fn()
      await render(<Range rootProps={{ onValueChange }} />)

      await enter(input(), '6000')
      await blur(input())

      expect(values(onValueChange)).toEqual(prefixes('6000'))
      expect(hidden().value).toBe('6000')
      expect(input().value).toBe(money(P, '6000'))
    })

    it('writes min and max given as numbers as min="1" and max="5000", and max="5000.00" as 5000', async () => {
      await render(<Price rootProps={{ min: 1, max: 5000 }} />)
      await render(<Price suffix="-string" rootProps={{ max: '5000.00' }} />)

      expect(hidden()).toHaveAttribute('min', '1')
      expect(hidden()).toHaveAttribute('max', '5000')
      expect(hidden('-string')).toHaveAttribute('max', '5000')
    })

    it.skipIf(isJSDOM)(
      'makes 9007199254740993 rangeOverflow against max="9007199254740992" and 9007199254740992 valid',
      async () => {
        await render(
          <Price rootProps={{ max: '9007199254740992', defaultValue: '9007199254740993' }} />,
        )
        await render(
          <Price
            suffix="-equal"
            rootProps={{ max: '9007199254740992', defaultValue: '9007199254740992' }}
          />,
        )

        expect(hidden().validity.rangeOverflow).toBe(true)
        expect(hidden('-equal').validity.rangeOverflow).toBe(false)
        expect(hidden('-equal').validity.valid).toBe(true)
      },
    )
  })

  describe('formatOnBlur', () => {
    it('shows the plain amount on focus with the caret after $1,2 mapped to after 12, formats it again on blur, and calls no onValueChange', async () => {
      const onValueChange = vi.fn()
      await render(<BlurFormat rootProps={{ defaultValue: '1234.5', onValueChange }} />)
      expect(input().value).toBe(money(A, '1234.5'))
      await select(input(), afterDigit(input().value, 2))

      await focus(input())
      expect(input().value).toBe(plainText(A.locale, '1234.5', 2))
      expect(selection(input())).toEqual(at(afterDigit(plainText(A.locale, '1234.5', 2), 2)))
      await blur(input())

      expect(input().value).toBe(money(A, '1234.5'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('edits the plain text while focused and reports the grouped text as formattedValue', async () => {
      const onValueChange = vi.fn()
      await render(<BlurFormat rootProps={{ onValueChange }} />)

      await enter(input(), '1234')

      expect(input().value).toBe(plainText(A.locale, '1234', 0))
      expect(details(onValueChange).formattedValue).toBe(money(A, '1234', 0))
    })

    it('shows the plain German amount focused in Euro with the prop', async () => {
      await render(<Euro rootProps={{ formatOnBlur: true, defaultValue: '1234.5' }} />)

      await focus(input())

      expect(input().value).toBe(plainText(SPECS.Euro.locale, '1234.5', 2))
    })

    it('keeps the hidden input and FormData as without the prop', async () => {
      await render(<BlurFormat form="native" />)

      await enter(input(), '1234.5')

      expect(input().value).toBe(plainText(A.locale, '1234.5', 1))
      expect(hidden().value).toBe('1234.5')
      expect(entries(form())).toEqual([['amount', '1234.5']])
    })

    it('shows a negative with U+2212 focused', async () => {
      await render(<BlurFormat rootProps={{ defaultValue: '-1234.5' }} />)

      await focus(input())

      expect(input().value).toBe(plainText(A.locale, '-1234.5', 2))
      expect(input().value.startsWith(MINUS)).toBe(true)
    })
  })

  describe('outside symbol', () => {
    it('shows the amount without $ in Outside and a Symbol $ with aria-hidden and data-side="inline-start"', async () => {
      await render(<Outside rootProps={{ defaultValue: '1234.5' }} />)

      expect(input().value).toBe(outsideText(A, '1234.5'))
      expect(symbolPart().tagName).toBe('SPAN')
      expect(symbolPart().textContent).toBe(symbolOf(A))
      expect(symbolPart()).toHaveAttribute('aria-hidden', 'true')
      expect(symbolPart()).not.toHaveAttribute('role')
      expect(symbolPart()).toHaveAttribute('data-side', 'inline-start')
    })

    it('shows the amount without € and the space in OutsideEuro, the Symbol € with data-side="inline-end"', async () => {
      await render(<OutsideEuro rootProps={{ defaultValue: '1234.5' }} />)

      expect(input().value).toBe(outsideText(SPECS.Euro, '1234.5'))
      expect(input().value).not.toMatch(/[\s\u00a0\u202f]/)
      expect(symbolPart().textContent).toBe(symbolOf(SPECS.Euro))
      expect(sideOf(SPECS.Euro)).toBe('inline-end')
      expect(symbolPart()).toHaveAttribute('data-side', 'inline-end')
    })

    it("draws USD for currencyDisplay 'code' and $ for 'narrowSymbol' in en-CA", async () => {
      const code = { ...A, format: { currencyDisplay: 'code' } }
      const narrow = {
        currency: 'USD',
        locale: 'en-CA',
        format: { currencyDisplay: 'narrowSymbol' },
      }
      await render(<Outside spec={code} />)
      await render(<Outside suffix="-narrow" spec={narrow} />)

      expect(symbolPart().textContent).toBe(symbolOf(code))
      expect(symbolPart().textContent).toBe('USD')
      expect(symbolPart('-narrow').textContent).toBe(symbolOf(narrow))
    })

    it('lets children replace the Symbol’s text and render get symbol and side', async () => {
      await render(<Outside symbolProps={{ children: 'US dollars' }} />)
      await render(
        <Outside
          suffix="-render"
          symbolProps={{
            render: (props: any, state: any) => (
              <span {...props}>{`${state.symbol}|${state.side}`}</span>
            ),
          }}
        />,
      )

      expect(symbolPart().textContent).toBe('US dollars')
      expect(symbolPart('-render').textContent).toBe(`${symbolOf(A)}|inline-start`)
    })

    it('sets data-negative, data-focused and data-disabled on the Symbol as on the Root, and shows Franc outside beside CHF', async () => {
      await render(<Outside rootProps={{ defaultValue: '-12' }} />)
      await render(<Outside suffix="-disabled" rootProps={{ disabled: true }} />)
      await render(
        <Outside suffix="-franc" spec={SPECS.Franc} rootProps={{ defaultValue: '-1234.5' }} />,
      )

      await focus(input())

      for (const name of ['data-negative', 'data-focused']) {
        expect(root()).toHaveAttribute(name)
        expect(symbolPart()).toHaveAttribute(name)
      }
      expect(root('-disabled')).toHaveAttribute('data-disabled')
      expect(symbolPart('-disabled')).toHaveAttribute('data-disabled')
      expect(symbolPart('-disabled')).not.toHaveAttribute('data-negative')
      expect(input('-franc').value).toBe(outsideText(SPECS.Franc, '-1234.5'))
      expect(symbolPart('-franc').textContent).toBe(symbolOf(SPECS.Franc))
    })

    it('types, deletes and places the caret in Outside as in Amount', async () => {
      await render(<Outside />)
      await render(<Amount suffix="-amount" />)
      const outside = [...(await typeAndRecord('', '1234')), await backspaceAfterGroup('')]
      const amount = [
        ...(await typeAndRecord('-amount', '1234')),
        await backspaceAfterGroup('-amount'),
      ]

      const meaning = (seen: typeof outside) => seen.map(({ value, digits }) => [value, digits])
      expect(meaning(outside)).toEqual(meaning(amount))
      expect(meaning(outside).at(-1)).toEqual(['234', 0])
    })
  })

  describe.skipIf(isJSDOM)('rtl', () => {
    it('gives the same value and caret offsets in Shekel as left to right when typing', async () => {
      await render(<Rtl />)
      await render(<Shekel suffix="-ltr" />)

      const rtl = await typeAndRecord('', '1234')
      const ltr = await typeAndRecord('-ltr', '1234')

      expect(getComputedStyle(byTestId('page')).direction).toBe('rtl')
      expect(rtl.at(-1)?.value).toBe('1234')
      expect(rtl).toEqual(ltr)
      expect(rtl.at(-1)?.selection).toEqual(at(afterDigit(money(SPECS.Shekel, '1234', 0), 4)))
    })

    it('deletes as left to right with Backspace after a group mark', async () => {
      await render(<Rtl />)
      await render(<Shekel suffix="-ltr" />)
      await enter(input(), '1234')
      const rtl = await backspaceAfterGroup('')
      await enter(input('-ltr'), '1234')

      const ltr = await backspaceAfterGroup('-ltr')

      expect(rtl.value).toBe('234')
      expect(rtl).toEqual(ltr)
    })

    it('lays out Outside’s inline-start Symbol at the start edge of the right-to-left page', async () => {
      await render(<Rtl />)

      const symbolBox = symbolPart('-outside').getBoundingClientRect()
      const inputBox = input('-outside').getBoundingClientRect()

      expect(symbolPart('-outside')).toHaveAttribute('data-side', 'inline-start')
      expect(getComputedStyle(root('-outside')).direction).toBe('rtl')
      expect(symbolBox.left).toBeGreaterThanOrEqual(inputBox.right - 1)
    })
  })

  describe('forms and reset', () => {
    it('submits price=1234.5 from InForm', async () => {
      let submitted: Array<[string, FormDataEntryValue]> = []
      const onSubmit = vi.fn((event: any) => {
        event.preventDefault()
        submitted = Array.from(new FormData(event.currentTarget).entries())
      })
      const { user } = await render(<InForm formProps={{ onSubmit }} />)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(submitted).toEqual([['price', '1234.5']])
    })

    it('submits price= for the empty Root, adds no entry for the Input, and submits under the Field’s name over the Root’s', async () => {
      await render(<InForm rootProps={{ defaultValue: null }} />)
      await render(<InForm suffix="-field" fieldProps={{ name: 'cost' }} />)

      expect(entries(form())).toEqual([['price', '']])
      expect(entries(form('-field'))).toEqual([['cost', '1234.5']])
    })

    it('submits nothing when Disabled, and submits with a form outside it named by form="f"', async () => {
      const outside = outsideForm('f')
      await render(<Disabled form="native" rootProps={{ defaultValue: '1234.5' }} />)
      await render(<Price suffix="-outside" rootProps={{ form: 'f', defaultValue: '1234.5' }} />)

      expect(input()).toBeDisabled()
      expect(hidden()).toBeDisabled()
      expect(entries(form())).toEqual([])
      expect(entries(outside)).toEqual([['price', '1234.5']])
    })

    it('gives Base UI Form’s onFormSubmit 1234.5 under price', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Price
          form="base"
          fieldProps={{ name: 'price' }}
          formProps={{ onFormSubmit }}
          rootProps={{ defaultValue: '1234.5' }}
        />,
      )

      await user.click(byTestId('submit'))

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ price: '1234.5' })
    })

    it('submits 12345678901234567890.12 from Big exactly', async () => {
      await render(<Big form="native" rootProps={{ defaultValue: BIG }} />)

      expect(entries(form())).toEqual([['amount', BIG]])
    })

    it('calls onValueChange(1234.5, form-reset) once for form.reset() and for the reset button, and the Input and the hidden input agree', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} />)
      const resets = () => reasons(onValueChange).filter((reason) => reason === 'form-reset')
      await focus(input())
      await selectAll(input())
      await typeKeys(input(), '9')
      await blur(input())

      await resetForm(form())
      expect(resets()).toHaveLength(1)
      expect(values(onValueChange).at(-1)).toBe('1234.5')
      expect(input().value).toBe(money(P, '1234.5'))
      expect(hidden().value).toBe('1234.5')
      await focus(input())
      await selectAll(input())
      await typeKeys(input(), '7')
      expect(hidden().value).toBe('7')
      await user.click(byTestId('reset'))
      await afterTasks()

      expect(resets()).toHaveLength(2)
      expect(values(onValueChange).at(-1)).toBe('1234.5')
      expect(input().value).toBe(money(P, '1234.5'))
      expect(hidden().value).toBe('1234.5')
    })

    it('keeps the value when a reset listener calls preventDefault(), and calls nothing for a reset at defaultValue', async () => {
      const onValueChange = vi.fn()
      const onUntouchedChange = vi.fn()
      await render(<InForm rootProps={{ onValueChange }} />)
      await render(<InForm suffix="-untouched" rootProps={{ onValueChange: onUntouchedChange }} />)
      await focus(input())
      await selectAll(input())
      await typeKeys(input(), '9')
      await blur(input())
      form().addEventListener('reset', (event) => event.preventDefault())

      await resetForm(form())
      await resetForm(form('-untouched'))

      expect(input().value).toBe(money(P, '9'))
      expect(hidden().value).toBe('9')
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(input('-untouched').value).toBe(money(P, '1234.5'))
      expect(onUntouchedChange).not.toHaveBeenCalled()
    })

    it('writes the Root’s value back into the Input when the form-reset change is canceled', async () => {
      const onValueChange = vi.fn((_value: string | null, eventDetails: any) => {
        if (eventDetails.reason === 'form-reset') {
          eventDetails.cancel()
        }
      })
      await render(<InForm rootProps={{ onValueChange }} />)
      await focus(input())
      await selectAll(input())
      await typeKeys(input(), '9')
      await blur(input())

      await resetForm(form())

      expect(reasons(onValueChange)).toEqual(['input-change', 'form-reset'])
      expect(input().value).toBe(money(P, '9'))
      expect(hidden().value).toBe('9')
    })

    it('requests null for Controlled, which has no defaultValue, and shows what its state says', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled form="native" onValueChange={onValueChange} />)
      await enter(input(), '12')
      await blur(input())

      await resetForm(form())

      expect(values(onValueChange).at(-1)).toBe(null)
      expect(reasons(onValueChange).at(-1)).toBe('form-reset')
      expect(input().value).toBe('')
      expect(hidden().value).toBe('')
    })
  })

  describe('field validation', () => {
    it('makes Range submitted empty valueMissing with its Field.Error, data-invalid and aria-invalid, and a lone − too', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Range formProps={{ onFormSubmit }} />)
      await render(<Range suffix="-sign" rootProps={{ min: undefined }} />)
      expect(root()).not.toHaveAttribute('data-invalid')

      await user.click(byTestId('submit'))
      await enter(input('-sign'), '-')
      expect(input('-sign').value).toBe(MINUS)
      await user.click(byTestId('submit-sign'))

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(hidden().validity.valueMissing).toBe(true)
      expect(byTestId('error-missing')).toHaveTextContent('Enter a price')
      expect(root()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('data-invalid')
      expect(input()).toHaveAttribute('aria-invalid', 'true')
      expect(input('-sign').value).toBe('')
      expect(hidden('-sign').validity.valueMissing).toBe(true)
      expect(byTestId('error-missing-sign')).toHaveTextContent('Enter a price')
    })

    it('sets no aria-invalid by default, none under onBlur until the blur, and revalidates each edit under onChange', async () => {
      await render(<Range />)
      await render(<Range suffix="-blur" fieldProps={{ validationMode: 'onBlur' }} />)
      await render(<Range suffix="-change" fieldProps={{ validationMode: 'onChange' }} />)
      await enter(input(), '6000')
      await focus(byTestId('after'))
      expect(input()).not.toHaveAttribute('aria-invalid', 'true')
      await enter(input('-blur'), '6000')
      expect(input('-blur')).not.toHaveAttribute('aria-invalid', 'true')
      await focus(byTestId('after-blur'))
      expect(input('-blur')).toHaveAttribute('aria-invalid', 'true')

      await enter(input('-change'), '6')
      expect(input('-change')).not.toHaveAttribute('aria-invalid', 'true')
      await typeKeys(input('-change'), '000')
      expect(input('-change')).toHaveAttribute('aria-invalid', 'true')
      await pressDelete(input('-change'), 'Backspace')

      expect(input('-change')).not.toHaveAttribute('aria-invalid', 'true')
    })

    it('gives Field’s validate 1234.5, and null when empty', async () => {
      const validate = vi.fn(() => null)
      await render(<Price fieldProps={{ validate, validationMode: 'onBlur' }} />)
      await enter(input(), '1234.5')
      await blur(input())
      expect(validate).toHaveBeenLastCalledWith('1234.5', expect.anything())
      await focus(input())
      await selectAll(input())

      await pressDelete(input(), 'Backspace')
      await blur(input())

      expect(hidden().value).toBe('')
      expect(validate).toHaveBeenLastCalledWith(null, expect.anything())
    })

    it('focuses the Input through the hidden input on an invalid submit', async () => {
      const { user } = await render(<Range />)
      expect(input()).not.toHaveFocus()

      await user.click(byTestId('submit'))

      expect(input()).toHaveFocus()
    })

    it('sets data-touched after the blur and data-dirty after an edit; data-filled and data-focused follow', async () => {
      await render(<Amount />)
      for (const name of ['data-touched', 'data-dirty', 'data-filled', 'data-focused']) {
        expect(root()).not.toHaveAttribute(name)
      }

      await focus(input())
      expect(root()).toHaveAttribute('data-focused')
      expect(input()).toHaveAttribute('data-focused')
      await typeKeys(input(), '5')
      expect(root()).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-filled')
      expect(input()).toHaveAttribute('data-filled')
      await focus(byTestId('after'))

      expect(root()).toHaveAttribute('data-touched')
      expect(input()).toHaveAttribute('data-touched')
      expect(root()).not.toHaveAttribute('data-focused')
    })

    it('merges an app aria-describedby with the Description’s and the Error’s ids', async () => {
      const { user } = await render(
        <div>
          <p id="hint">Up to $5,000.00</p>
          <Range inputProps={{ 'aria-describedby': 'hint' }} />
        </div>,
      )

      await user.click(byTestId('submit'))

      const ids = input().getAttribute('aria-describedby')?.split(' ') ?? []
      expect(ids).toContain('hint')
      expect(ids).toContain(description().id)
      expect(ids).toContain(byTestId('error-missing').id)
    })

    it('takes no edit in ReadOnly, keeps copy, and bars its hidden input from validation', async () => {
      const onValueChange = vi.fn()
      await render(<ReadOnly rootProps={{ defaultValue: '12', onValueChange }} />)
      const text = input().value
      await focus(input())

      await act(async () => {
        dispatchBeforeInput(input(), 'insertText', { data: '3' })
      })
      await keyDown(input(), undoKeys(false))
      const copy = new Event('copy', { bubbles: true, cancelable: true })

      expect(input().dispatchEvent(copy)).toBe(true)
      expect(input().value).toBe(text)
      expect(input().readOnly).toBe(true)
      expect(hidden().readOnly).toBe(true)
      expect(hidden().willValidate).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('server and hydration', () => {
    it('renders the formatted text, inputmode="decimal", and the hidden value, min and step', async () => {
      const { container } = await renderToString(<Price rootProps={{ defaultValue: '1234.5' }} />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement
      const serverInput = server('input') as HTMLInputElement
      const serverHidden = server('root').lastElementChild as HTMLInputElement

      expect(serverInput.getAttribute('value')).toBe(money(P, '1234.5'))
      expect(serverInput).toHaveAttribute('inputmode', 'decimal')
      expect(serverHidden.getAttribute('value')).toBe('1234.5')
      expect(serverHidden).toHaveAttribute('min', '0')
      expect(serverHidden).toHaveAttribute('step', 'any')
    })

    it('renders the empty Price with an empty value and no data-filled', async () => {
      const { container } = await renderToString(<Price />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect((server('input') as HTMLInputElement).value).toBe('')
      expect(server('root')).not.toHaveAttribute('data-filled')
      expect(server('input')).not.toHaveAttribute('data-filled')
    })

    it('renders Outside’s Symbol with data-side and the text without it, and Accounting’s negative in parentheses', async () => {
      const outside = await renderToString(<Outside rootProps={{ defaultValue: '1234.5' }} />)
      const symbol = outside.container.querySelector('[data-testid="symbol"]') as HTMLElement

      expect(symbol.textContent).toBe(symbolOf(A))
      expect(symbol).toHaveAttribute('data-side', 'inline-start')
      expect(
        (outside.container.querySelector('[data-testid="input"]') as HTMLInputElement).value,
      ).toBe(outsideText(A, '1234.5'))
      const accounting = await renderToString(
        <Accounting suffix="-accounting" rootProps={{ defaultValue: '-1234.5' }} />,
      )
      expect(
        (accounting.container.querySelector('[data-testid="input-accounting"]') as HTMLInputElement)
          .value,
      ).toBe(money(ACCOUNTING, '-1234.5'))
    })

    it.each([
      { name: 'Price', element: () => <Price rootProps={{ defaultValue: '1234.5' }} /> },
      { name: 'Outside', element: () => <Outside rootProps={{ defaultValue: '1234.5' }} /> },
      { name: 'Accounting', element: () => <Accounting rootProps={{ defaultValue: '-1234.5' }} /> },
    ])('hydrates $name with no mismatch', async ({ element }) => {
      const { container, hydrate } = await renderToString(element())
      const text = (container.querySelector('[data-testid="input"]') as HTMLInputElement).value

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(input().value).toBe(text)
    })

    it('replaces a server text that differs only in its symbol with the client’s text at registration, with no onValueChange', async () => {
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(
        <Yen rootProps={{ defaultValue: '1234', onValueChange }} />,
      )
      const serverInput = container.querySelector('[data-testid="input"]') as HTMLInputElement
      const client = money(SPECS.Yen, '1234')
      const other = client.includes('￥') ? client.replace('￥', '¥') : client.replace('¥', '￥')
      expect(other).not.toBe(client)
      setNativeValue(serverInput, other)

      await hydrate()
      await settle()

      expect(input().value).toBe(client)
      expect(hidden().value).toBe('1234')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reads a text typed into the server-rendered Input before hydration and reports it once with input-change', async () => {
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(<Price rootProps={{ onValueChange }} />)
      setNativeValue(container.querySelector('[data-testid="input"]') as HTMLInputElement, '1234')

      await hydrate()
      await settle()

      expect(values(onValueChange)).toEqual(['1234'])
      expect(reasons(onValueChange)).toEqual(['input-change'])
      expect(hidden().value).toBe('1234')
    })

    it('renders inputmode="decimal" for Amount on the server and "text" after mount on iOS, with no mismatch', async () => {
      platformState.ios = true
      const { container, hydrate } = await renderToString(<Amount />)
      expect(container.querySelector('[data-testid="input"]')).toHaveAttribute(
        'inputmode',
        'decimal',
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(input()).toHaveAttribute('inputmode', 'text')
    })
  })

  describe.skipIf(isJSDOM)('real keys', () => {
    it('gives the formatted 1234.5 for real typing of 1234.5', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Amount />)
      await focus(input())

      await act(async () => browserUser.keyboard('1234.5'))
      await settle()

      expect(input().value).toBe(money(A, '1234.5', 1))
      expect(hidden().value).toBe('1234.5')
    })

    it('deletes the digit before a group mark with the real Backspace key', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Amount />)
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1) + 1)

      await act(async () => browserUser.keyboard('{Backspace}'))
      await settle()

      expect(input().value).toBe(money(A, '234', 0))
    })

    it('restores the value and the caret with real Ctrl+Z then Ctrl+Shift+Z', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Amount />)
      await focus(input())
      await act(async () => browserUser.keyboard('123'))
      await settle()
      expect(input().value).toBe(money(A, '123', 0))

      await act(async () => browserUser.keyboard('{Control>}z{/Control}'))
      await settle()
      expect(input().value).toBe(money(A, '12', 0))
      expect(selection(input())).toEqual(atEnd(input()))
      await act(async () => browserUser.keyboard('{Control>}{Shift>}z{/Shift}{/Control}'))
      await settle()

      expect(input().value).toBe(money(A, '123', 0))
      expect(selection(input())).toEqual(atEnd(input()))
    })

    it('reads a real paste of 1.234,56 from the clipboard as 1234.56', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Amount />)
      const source = plainInput()
      setNativeValue(source, '1.234,56')
      await focus(source)
      await act(async () => {
        source.select()
      })
      await act(async () => browserUser.copy())
      await focus(input())

      await act(async () => browserUser.paste())
      await settle()

      expect(hidden().value).toBe('1234.56')
    })

    it('puts 234 on the clipboard and leaves 1 with a real cut', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Amount />)
      const target = plainInput()
      await enter(input(), '1234')
      await select(input(), afterDigit(input().value, 1) + 1, afterDigit(input().value, 4))

      await act(async () => browserUser.cut())
      await settle()
      expect(hidden().value).toBe('1')
      expect(input().value).toBe(money(A, '1', 0))
      await focus(target)
      await act(async () => browserUser.paste())

      await waitFor(() => {
        expect(target.value).toBe('234')
      })
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for type="number" and renders type="text"', async () => {
      await expect(async () => {
        await render(<Price inputProps={{ type: 'number' }} />)
        await flushWarnings()
      }).toWarnDev(TYPE_REFUSED)

      expect(input()).toHaveAttribute('type', 'text')
    })

    it.each([
      { name: 'name', props: { name: 'other' }, attribute: 'name' },
      { name: 'required', props: { required: true }, attribute: 'required' },
      { name: 'min', props: { min: '1' }, attribute: 'min' },
      { name: 'max', props: { max: '9' }, attribute: 'max' },
    ])('warns for $name on the Input and does not write it', async ({ name, props, attribute }) => {
      await expect(async () => {
        await render(<Price inputProps={props} />)
        await flushWarnings()
      }).toWarnDev(inputPropWarning(name))

      expect(input()).not.toHaveAttribute(attribute)
    })

    it('warns for currency="US" and renders a plain decimal with 2 fraction digits and an empty Symbol', async () => {
      await expect(async () => {
        await render(<Outside rootProps={{ currency: 'US', defaultValue: '12.5' }} />)
        await flushWarnings()
      }).toWarnDev(INVALID_CURRENCY)

      expect(input().value).toBe(
        new Intl.NumberFormat('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(12.5),
      )
      expect(symbolPart().textContent).toBe('')
    })

    it("warns for an outside 'abc' and reads it as null, reported once with none, and warns for an outside number and reads it as a string", async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Controlled next="abc" onValueChange={onValueChange} />)

      await expect(async () => {
        await clickWithoutFocus(byTestId('set-value'))
        await settle()
        await flushWarnings()
      }).toWarnDev(INVALID_VALUE)
      expect(values(onValueChange)).toEqual([null])
      expect(reasons(onValueChange)).toEqual(['none'])
      await setProps({ next: 12.5 })

      await expect(async () => {
        await clickWithoutFocus(byTestId('set-value'))
        await settle()
        await flushWarnings()
      }).toWarnDev(NUMBER_VALUE)

      expect(hidden().value).toBe('12.5')
      expect(input().value).toBe(money(A, '12.5'))
    })

    it('warns for a minimumFractionDigits above maximumFractionDigits and lowers it, and for maximumFractionDigits 101 and uses the currency’s digits', async () => {
      await expect(async () => {
        await render(
          <Amount
            spec={{ ...A, format: { minimumFractionDigits: 3, maximumFractionDigits: 2 } }}
            rootProps={{ defaultValue: '12.5' }}
          />,
        )
        await flushWarnings()
      }).toWarnDev(FRACTION_ORDER)
      await expect(async () => {
        await render(
          <Amount
            suffix="-bounds"
            spec={{ ...A, format: { maximumFractionDigits: 101 } }}
            rootProps={{ defaultValue: '12.5' }}
          />,
        )
        await flushWarnings()
      }).toWarnDev(FRACTION_BOUNDS)

      expect(input().value).toBe(money(A, '12.5', 2))
      expect(input('-bounds').value).toBe(money(A, '12.5'))
    })

    it('warns for a Symbol with currencyPlacement="inline" and renders nothing for it', async () => {
      await expect(async () => {
        await render(<Amount symbol />)
        await flushWarnings()
      }).toWarnDev(INLINE_SYMBOL)

      expect(screen.queryByTestId('symbol')).toBe(null)
    })

    it('warns for min="abc" and ignores it', async () => {
      await expect(async () => {
        await render(<Amount rootProps={{ min: 'abc' }} />)
        await flushWarnings()
      }).toWarnDev(INVALID_BOUND)

      expect(hidden()).not.toHaveAttribute('min')
      expect(input()).toHaveAttribute('inputmode', 'decimal')
    })

    it('warns for value without onValueChange, and for a Root with no Input one tick after mount', async () => {
      await expect(async () => {
        await render(<Amount rootProps={{ value: '12' }} />)
        await flushWarnings()
      }).toWarnDev(UNHANDLED_VALUE)

      await expect(async () => {
        await render(<CurrencyInput.Root data-testid="lonely" currency="USD" locale="en-US" />)
        await flushWarnings()
      }).toWarnDev(NO_INPUT)
    })

    it('warns nothing for Price', async () => {
      await expect(async () => {
        await render(<Price rootProps={{ defaultValue: '1234.5' }} />)
        await flushWarnings()
      }).not.toWarnDev()
    })
  })

  describe('unmount', () => {
    it('fires nothing after unmount: no reset handling, no fallback read, no composition commit', async () => {
      const outside = outsideForm('outside-form')
      const onValueChange = vi.fn()
      const { unmount } = await render(
        <Price rootProps={{ form: 'outside-form', defaultValue: '12', onValueChange }} />,
      )
      await focus(input())
      await selectAll(input())
      await typeKeys(input(), '9')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const detached = input()
      const session = composition(detached)
      await session.start()
      await session.update('9')
      unmount()

      await expect(async () => {
        await expect(async () => {
          outside.reset()
          await afterTasks()
          await inputOnly(detached, '401.00')
          await session.end('9')
          await afterTasks()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('types normally when remounted in Strict Mode', async () => {
      const onValueChange = vi.fn()
      await render(
        <React.StrictMode>
          <InForm rootProps={{ defaultValue: null, onValueChange }} />
        </React.StrictMode>,
      )

      await enter(input(), '12')

      expect(values(onValueChange)).toEqual(['1', '12'])
      expect(input().value).toBe(money(P, '12', 0))
    })

    it('leaves the other Root as it was on a reset of one form', async () => {
      await render(
        <Two
          first={{ rootProps: { defaultValue: null } }}
          second={{ rootProps: { defaultValue: null } }}
        />,
      )
      await enter(input(), '5')
      await enter(input('-2'), '7')

      await resetForm(form())

      expect(input().value).toBe('')
      expect(input('-2').value).toBe(money(P, '7', 0))
      expect(entries(form('-2'))).toEqual([['price', '7']])
    })

    it('keeps each Root’s history its own', async () => {
      await render(
        <Two
          first={{ rootProps: { defaultValue: null } }}
          second={{ rootProps: { defaultValue: null } }}
        />,
      )
      await enter(input(), '5')
      await enter(input('-2'), '7')
      await focus(input())

      expect(await keyDown(input(), undoKeys(false))).toBe(true)

      expect(input().value).toBe('')
      expect(hidden('-2').value).toBe('7')
      expect(input('-2').value).toBe(money(P, '7'))
    })

    it('throws nothing when the Root unmounts, mounts and unmounts again, and a beforeinput on the detached Input is not prevented', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Toggled rootProps={{ onValueChange }} />)
      let detached: HTMLInputElement | null = null

      await expect(async () => {
        await expect(async () => {
          await user.click(byTestId('toggle'))
          await user.click(byTestId('toggle'))
          await enter(input(), '5')
          detached = input()
          await user.click(byTestId('toggle'))
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(values(onValueChange)).toEqual(['5'])
      expect(screen.queryByTestId('input')).toBe(null)
      expect(dispatchBeforeInput(detached!, 'insertText', { data: '1' })).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })
})
