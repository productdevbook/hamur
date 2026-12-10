import { describe, expect, it } from 'vitest'
import {
  CURRENCY_MINOR_UNITS,
  CURRENCY_MINOR_UNITS_PUBLISHED,
  EMPTY_CURRENCY_INPUT_STATE,
  canonicalizeDecimal,
  compareDecimal,
  formatCurrencyInput,
  formatCurrencyInputText,
  getCurrencyFractionDigits,
  getCurrencyInputBlurState,
  getCurrencyInputConfig,
  getCurrencyInputEdit,
  getCurrencyInputMode,
  getCurrencyInputRangeAttributes,
  getCurrencyInputState,
  mapCurrencyInputCaret,
  parseCurrencyInputText,
  readCurrencyInputText,
  roundDecimal,
} from '../src'
import type {
  CurrencyInputConfig,
  CurrencyInputEditOptions,
  CurrencyInputFormat,
  CurrencyInputRoundingMode,
  CurrencyInputState,
} from '../src'

const MINUS = '−'

function intl(
  value: string,
  locale: string,
  currency: string,
  options: Intl.NumberFormatOptions = {},
) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, ...options })
    .format(value as unknown as number)
    .replaceAll('-', MINUS)
}

function config(
  currency = 'USD',
  locale = 'en-US',
  format: CurrencyInputFormat = {},
  currencyPlacement: 'inline' | 'outside' = 'inline',
) {
  return getCurrencyInputConfig({ currency, locale, format, currencyPlacement })
}

const USD = config()

function state(value: string, negative = false): CurrencyInputState {
  const [integer, fraction] = value.split('.')
  return { negative, integer, fraction: fraction ?? null }
}

function focusedText(value: CurrencyInputState, cfg: CurrencyInputConfig = USD) {
  return formatCurrencyInputText(value, cfg, { focused: true }).text
}

function edit(
  current: CurrencyInputState,
  caret: number | [number, number],
  inputType: string,
  data: string | null = null,
  overrides: Partial<CurrencyInputEditOptions> = {},
) {
  const cfg = overrides.config ?? USD
  const [selectionStart, selectionEnd] = typeof caret === 'number' ? [caret, caret] : caret
  return getCurrencyInputEdit({
    text: formatCurrencyInputText(current, cfg, { focused: true, plain: overrides.plain }).text,
    selectionStart,
    selectionEnd,
    inputType,
    data,
    state: current,
    config: cfg,
    negativesAllowed: true,
    ...overrides,
  })!
}

function after(text: string, char: string, occurrence = 1) {
  let index = -1
  for (let count = 0; count < occurrence; count += 1) {
    index = text.indexOf(char, index + 1)
  }
  return index + char.length
}

describe('minor units', () => {
  it('lists the ISO 4217 list one codes with 0, 3 and 4 digits of its publication', () => {
    expect(CURRENCY_MINOR_UNITS_PUBLISHED).toBe('2026-09-17')
    const byDigits = (digits: number) =>
      Object.keys(CURRENCY_MINOR_UNITS)
        .filter((code) => CURRENCY_MINOR_UNITS[code] === digits)
        .sort()
    expect(byDigits(0)).toEqual([
      'BIF',
      'CLP',
      'DJF',
      'GNF',
      'ISK',
      'JPY',
      'KMF',
      'KRW',
      'PYG',
      'RWF',
      'UGX',
      'UYI',
      'VND',
      'VUV',
      'XAF',
      'XOF',
      'XPF',
    ])
    expect(byDigits(3)).toEqual(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'])
    expect(byDigits(4)).toEqual(['CLF', 'UYW'])
  })

  it('gives 2 for a well-formed code that is not listed', () => {
    expect(getCurrencyFractionDigits('USD')).toBe(2)
    expect(getCurrencyFractionDigits('ZZZ')).toBe(2)
  })

  it('gives 2 for a code whose minor units are N.A.', () => {
    expect(getCurrencyFractionDigits('XAU')).toBe(2)
    expect(getCurrencyFractionDigits('XXX')).toBe(2)
  })

  it('reads the code in any case', () => {
    expect(getCurrencyFractionDigits('jpy')).toBe(0)
    expect(getCurrencyFractionDigits('Kwd')).toBe(3)
    expect(config('kwd').currency).toBe('KWD')
  })
})

describe('config', () => {
  it.each([
    { name: 'en-US USD', currency: 'USD', locale: 'en-US' },
    { name: 'de-DE EUR', currency: 'EUR', locale: 'de-DE' },
    { name: 'de-CH CHF', currency: 'CHF', locale: 'de-CH' },
    { name: 'nl-NL EUR', currency: 'EUR', locale: 'nl-NL' },
    { name: 'he-IL ILS', currency: 'ILS', locale: 'he-IL' },
    { name: 'ar-EG EGP', currency: 'EGP', locale: 'ar-EG' },
  ])('reads the affixes, marks, digits, side and symbol of $name', ({ currency, locale }) => {
    const cfg = config(currency, locale)
    const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(
      -1234.5,
    )
    const value = (type: string) => parts.find((part) => part.type === type)?.value
    expect(cfg.decimal).toBe(value('decimal'))
    expect(cfg.group).toBe(value('group'))
    expect(cfg.symbol).toBe(value('currency'))
    const digits = new Intl.NumberFormat(locale, { useGrouping: false }).format(9876543210)
    expect(cfg.digits.join('')).toBe(Array.from(digits).reverse().join(''))
    const currencyIndex = parts.findIndex((part) => part.type === 'currency')
    const integerIndex = parts.findIndex((part) => part.type === 'integer')
    expect(cfg.side).toBe(currencyIndex < integerIndex ? 'inline-start' : 'inline-end')
    const text = intl('-1', locale, currency, { minimumFractionDigits: 2 })
    const one = new Intl.NumberFormat(locale, { style: 'currency', currency }).format(1)
    const number = one.slice(
      one.search(/\p{Nd}/u),
      one.length -
        Array.from(one)
          .reverse()
          .join('')
          .search(/\p{Nd}/u),
    )
    expect(cfg.affixes.negative.prefix + number + cfg.affixes.negative.suffix).toBe(text)
  })

  it('reads accounting from the format and shows it only unfocused', () => {
    const cfg = config('USD', 'en-US', { currencySign: 'accounting' })
    expect(cfg.accounting).toBe(true)
    const negative = state('1234.50', true)
    expect(formatCurrencyInputText(negative, cfg).text).toBe(
      intl('-1234.5', 'en-US', 'USD', { currencySign: 'accounting' }),
    )
    expect(focusedText(negative, cfg)).toBe(intl('-1234.5', 'en-US', 'USD'))
  })

  it('drops the currency and its space from the text with outside placement', () => {
    const euro = config('EUR', 'de-DE', {}, 'outside')
    const text = formatCurrencyInputText(state('1234.50', true), euro).text
    expect(text).toBe(
      new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2 })
        .format(-1234.5)
        .replaceAll('-', MINUS),
    )
    expect(euro.symbol).toBe('€')
    expect(euro.side).toBe('inline-end')
    const franc = config('CHF', 'de-CH', {}, 'outside')
    expect(formatCurrencyInputText(state('1234.50', true), franc).text.startsWith(MINUS)).toBe(true)
  })

  it('formats a plain decimal with 2 fraction digits for an ill-formed code', () => {
    const cfg = config('US')
    expect(cfg.valid).toBe(false)
    expect(cfg.warnings).toHaveLength(1)
    expect(cfg.maximumFractionDigits).toBe(2)
    expect(cfg.symbol).toBe('')
    expect(formatCurrencyInputText(state('12.50'), cfg).text).toBe(
      new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 }).format(12.5),
    )
  })

  it('applies the precision rules of the format', () => {
    expect(config('JPY', 'ja-JP', { maximumFractionDigits: 2 }).minimumFractionDigits).toBe(0)
    expect(config('HUF', 'hu-HU', { maximumFractionDigits: 0 }).minimumFractionDigits).toBe(0)
    const lowered = config('USD', 'en-US', { minimumFractionDigits: 3, maximumFractionDigits: 2 })
    expect(lowered.minimumFractionDigits).toBe(2)
    expect(lowered.warnings).toHaveLength(1)
    const outOfRange = config('KWD', 'en-US', { maximumFractionDigits: 101 })
    expect(outOfRange.maximumFractionDigits).toBe(3)
    expect(outOfRange.warnings).toHaveLength(1)
  })
})

describe('format', () => {
  it('formats a 22-digit and a 300-digit integer exactly', () => {
    const big = state('12345678901234567890.12')
    expect(formatCurrencyInputText(big, USD).text).toBe(
      intl('12345678901234567890.12', 'en-US', 'USD'),
    )
    const digits = `9${'0'.repeat(298)}1`
    const text = formatCurrencyInputText(state(digits), USD, { focused: true }).text
    expect(text.replace(/[^\d]/g, '')).toBe(digits)
  })

  it('gives the offsets of the sign, digits and mark, skipping groups, currency and bidi marks', () => {
    const shekel = config('ILS', 'he-IL')
    const formatted = formatCurrencyInputText(state('1234.5', true), shekel, { focused: true })
    const significant = formatted.positions.map((position) =>
      formatted.text.slice(position.start, position.end),
    )
    expect(significant).toEqual([MINUS, '1', '2', '3', '4', '.', '5'])
    expect(formatted.sign?.type).toBe('sign')
  })

  it('pads the fraction to the minimum only unfocused', () => {
    const value = state('12.5')
    expect(formatCurrencyInputText(value, USD).text).toBe(intl('12.5', 'en-US', 'USD'))
    expect(focusedText(value)).toBe(
      intl('12.5', 'en-US', 'USD', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    )
  })

  it('writes U+2212 for the sign', () => {
    for (const [currency, locale] of [
      ['USD', 'en-US'],
      ['EUR', 'de-DE'],
      ['CHF', 'de-CH'],
      ['EUR', 'nl-NL'],
    ]) {
      const text = formatCurrencyInputText(state('1234.50', true), config(currency, locale)).text
      expect(text).toContain(MINUS)
      expect(text).not.toContain('-')
    }
  })

  it('groups the lakh way in en-IN', () => {
    const rupee = config('INR', 'en-IN')
    expect(formatCurrencyInputText(state('1234567'), rupee, { focused: true }).text).toBe(
      intl('1234567', 'en-IN', 'INR', { minimumFractionDigits: 0 }),
    )
  })

  it('writes the plain text with the sign, the locale digits and mark, and no grouping or currency', () => {
    const euro = config('EUR', 'de-DE')
    expect(
      formatCurrencyInputText(state('1234.50', true), euro, { focused: true, plain: true }).text,
    ).toBe(`${MINUS}1234,50`)
  })
})

describe('own-format reader', () => {
  it('drops groups and the currency and reads digits and the mark', () => {
    expect(readCurrencyInputText('$1,2345', USD)).toEqual({
      state: state('12345'),
      rejected: false,
    })
    expect(readCurrencyInputText(`${MINUS}$12.`, USD).state).toEqual({
      negative: true,
      integer: '12',
      fraction: '',
    })
  })

  it('takes a single other decimal key as the mark when the locale mark is absent', () => {
    const euro = config('EUR', 'de-DE')
    expect(readCurrencyInputText('12٫5', euro).state).toEqual(state('12.5'))
  })

  it('marks other characters as rejected', () => {
    expect(readCurrencyInputText('$12a', USD)).toEqual({ state: state('12'), rejected: true })
  })

  it('rejects a fraction past the maximum and an integer past 300 digits', () => {
    expect(readCurrencyInputText('$1.234', USD).state).toBe(null)
    expect(readCurrencyInputText('1'.repeat(301), USD).state).toBe(null)
  })
})

describe('paste parser', () => {
  const euro = config('EUR', 'de-DE')
  const yen = config('JPY', 'ja-JP')
  const dinar = config('KWD', 'en-US')

  it('removes format controls, currency labels and signs', () => {
    expect(parseCurrencyInputText('-R$ 1.234,56', USD)).toBe('-1234.56')
    expect(parseCurrencyInputText('‎$1,234.56', USD)).toBe('1234.56')
    expect(parseCurrencyInputText("CHF 1'234.56", USD)).toBe('1234.56')
  })

  it('reads spaces, apostrophes, U+066C and U+FF0C as group marks', () => {
    expect(parseCurrencyInputText('1 234,56 €', USD)).toBe('1234.56')
    expect(parseCurrencyInputText('1’234.56', USD)).toBe('1234.56')
    expect(parseCurrencyInputText('1，234', USD)).toBe('1234')
  })

  it('reads U+066B and U+FF0E as marks', () => {
    expect(parseCurrencyInputText('١٬٢٣٤٫٥', USD)).toBe('1234.5')
    expect(parseCurrencyInputText('12．5', USD)).toBe('12.5')
  })

  it('takes the last of . and , as the mark when both occur', () => {
    expect(parseCurrencyInputText('1.234,56', USD)).toBe('1234.56')
    expect(parseCurrencyInputText('1,234.56', euro)).toBe('1234.56')
  })

  it('reads a separator that occurs more than once as grouping', () => {
    expect(parseCurrencyInputText('1,234,567', USD)).toBe('1234567')
  })

  it('reads a lone separator as grouping only before three digits when three is above the maximum', () => {
    expect(parseCurrencyInputText('1.234', USD)).toBe('1234')
    expect(parseCurrencyInputText('1.234', dinar)).toBe('1.234')
    expect(parseCurrencyInputText('12.5', USD)).toBe('12.5')
  })

  it('requires three digits in the last group and two or three in the middle ones', () => {
    expect(parseCurrencyInputText('12,34,567.89', USD)).toBe('1234567.89')
    expect(parseCurrencyInputText('1.2.3', USD)).toBe(null)
    expect(parseCurrencyInputText('1,2345,678', USD)).toBe(null)
  })

  it('drops fraction zeros past the maximum', () => {
    expect(parseCurrencyInputText('401.00', yen)).toBe('401')
    expect(parseCurrencyInputText('401.00', euro)).toBe('401')
  })

  it('rejects any other fraction digit past the maximum', () => {
    expect(parseCurrencyInputText('12.50', yen)).toBe(null)
    expect(parseCurrencyInputText('1.2345', dinar)).toBe(null)
  })

  it('rejects an exponent, a letter or a text with no digit', () => {
    expect(parseCurrencyInputText('1e3', USD)).toBe(null)
    expect(parseCurrencyInputText('12k', USD)).toBe(null)
    expect(parseCurrencyInputText('abc', USD)).toBe(null)
  })
})

describe('edit', () => {
  it('moves the caret over a mark with digits on both sides and deletes a mark with none after (row 3)', () => {
    const value = state('12.34')
    const text = focusedText(value)
    const mark = text.indexOf('.')
    const back = edit(value, mark + 1, 'deleteContentBackward')
    expect(back.state).toEqual(value)
    expect(back.selectionStart).toBe(mark)
    const forward = edit(value, mark, 'deleteContentForward')
    expect(forward.state).toEqual(value)
    expect(forward.selectionStart).toBe(mark + 1)
    const lone = state('12.')
    expect(edit(lone, focusedText(lone).length, 'deleteContentBackward').state).toEqual(state('12'))
  })

  it('shifts typed digits into the fraction with fixedDecimalEntry (row 5)', () => {
    let current = EMPTY_CURRENCY_INPUT_STATE
    const values: string[] = []
    for (const digit of ['1', '0', '2', '5']) {
      const result = edit(current, focusedText(current).length, 'insertText', digit, {
        fixedDecimalEntry: true,
      })
      expect(result.selectionStart).toBe(result.text.length)
      current = result.state
      values.push(result.text)
    }
    expect(values).toEqual(['0.01', '0.10', '1.02', '10.25'].map((v) => intl(v, 'en-US', 'USD')))
    const middle = edit(current, after(focusedText(current), '1'), 'insertText', '5', {
      fixedDecimalEntry: true,
    })
    expect(middle.text).toBe(intl('150.25', 'en-US', 'USD'))
    expect(middle.selectionStart).toBe(after(middle.text, '5'))
    expect(edit(current, 3, 'insertText', '.', { fixedDecimalEntry: true }).state).toEqual(current)
  })

  it('inserts a digit at the caret and puts the caret after it (row 35)', () => {
    const value = state('1234')
    const result = edit(value, after(focusedText(value), '2'), 'insertText', '5')
    expect(result.text).toBe(intl('12534', 'en-US', 'USD', { minimumFractionDigits: 0 }))
    expect(result.selectionStart).toBe(after(result.text, '5'))
  })

  it('replaces an integer 0 and consumes a leading zero (row 36)', () => {
    const zero = state('0')
    expect(edit(zero, focusedText(zero).length, 'insertText', '5').state).toEqual(state('5'))
    const value = state('12')
    const result = edit(value, 1, 'insertText', '0')
    expect(result.state).toEqual(value)
    expect(result.rejected).toBe(false)
    expect(result.selectionStart).toBe(1)
  })

  it('rejects a digit into a full fraction wherever the caret is (row 37)', () => {
    const value = state('12.34')
    const result = edit(value, after('$12.34', '3'), 'insertText', '5')
    expect(result.rejected).toBe(true)
    expect(result.state).toEqual(value)
    expect(result.attempted).toBe('$12.354')
    expect(edit(value, focusedText(value).length, 'insertText', '5').rejected).toBe(true)
  })

  it('rejects a 301st integer digit (row 38)', () => {
    const value = state('1'.repeat(300))
    expect(edit(value, 1, 'insertText', '2').rejected).toBe(true)
  })

  it('types the mark with every decimal key and splits the integer at the caret (row 39)', () => {
    for (const key of ['.', ',', '٫', '．']) {
      expect(edit(state('12'), focusedText(state('12')).length, 'insertText', key).state).toEqual(
        state('12.'),
      )
    }
    expect(edit(state('1234'), after('$1,234', '2'), 'insertText', '.').state).toEqual(
      state('12.34'),
    )
    expect(edit(state('1234'), after('$1,234', '1'), 'insertText', '.').rejected).toBe(true)
    const empty = edit(EMPTY_CURRENCY_INPUT_STATE, 0, 'insertText', '.')
    expect(empty.text).toBe('$0.')
  })

  it('moves a caret at or before the mark after it on a second decimal key (row 40)', () => {
    const value = state('12.34')
    const before = edit(value, 1, 'insertText', '.')
    expect(before.state).toEqual(value)
    expect(before.selectionStart).toBe(4)
    const inFraction = edit(value, 5, 'insertText', '.')
    expect(inFraction.selectionStart).toBe(5)
    expect(inFraction.rejected).toBe(false)
  })

  it('rejects the decimal key with precision 0 (row 41)', () => {
    const yen = config('JPY', 'ja-JP')
    const value = state('12')
    expect(edit(value, 1, 'insertText', '.', { config: yen }).rejected).toBe(true)
    expect(
      edit(value, focusedText(value, yen).length, 'insertText', '5', {
        config: yen,
        fixedDecimalEntry: true,
      }).state,
    ).toEqual(state('125'))
  })

  it('consumes group marks and currency characters, moving past a group mark (row 42)', () => {
    const franc = config('CHF', 'de-CH')
    const value = state('1234')
    const text = focusedText(value, franc)
    const group = text.indexOf(franc.group)
    const result = edit(value, group, 'insertText', "'", { config: franc })
    expect(result.state).toEqual(value)
    expect(result.rejected).toBe(false)
    expect(result.selectionStart).toBe(group + franc.group.length)
    expect(edit(value, 2, 'insertText', '$').rejected).toBe(false)
  })

  it('toggles the sign with minus keys and keeps the caret (row 43)', () => {
    const value = state('12')
    const minus = edit(value, 3, 'insertText', '-')
    expect(minus.state).toEqual(state('12', true))
    expect(minus.selectionStart).toBe(after(minus.text, '2'))
    expect(edit(minus.state, 4, 'insertText', '−').state).toEqual(value)
    expect(edit(minus.state, 4, 'insertText', '+').state).toEqual(value)
    expect(edit(value, 3, 'insertText', '-', { negativesAllowed: false }).rejected).toBe(true)
    expect(edit(value, 3, 'insertText', '(').rejected).toBe(true)
  })

  it('shows a pending sign on an empty field (row 44)', () => {
    const pending = edit(EMPTY_CURRENCY_INPUT_STATE, 0, 'insertText', '-')
    expect(pending.text).toBe(MINUS)
    expect(pending.state).toEqual({ negative: true, integer: '', fraction: null })
    expect(edit(pending.state, 1, 'insertText', '5').state).toEqual(state('5', true))
  })

  it('rejects letters and operators with the attempted text (row 45)', () => {
    const value = state('12')
    for (const char of ['a', 'k', '=', 'e', '*']) {
      const result = edit(value, 3, 'insertText', char)
      expect(result.rejected).toBe(true)
      expect(result.attempted).toBe(`$12${char}`)
    }
  })

  it('deletes the nearest significant position, skipping groups and the currency (row 46)', () => {
    const value = state('1234')
    const backward = edit(value, 3, 'deleteContentBackward')
    expect(backward.state).toEqual(state('234'))
    expect(backward.selectionStart).toBe(1)
    const forward = edit(value, 2, 'deleteContentForward')
    expect(forward.state).toEqual(state('134'))
    expect(edit(value, 1, 'deleteContentBackward').state).toEqual(value)
    const negative = state('12', true)
    expect(edit(negative, 2, 'deleteContentBackward').state).toEqual(state('12'))
  })

  it('empties the text when no digit is left (row 47)', () => {
    const result = edit(state('5', true), 3, 'deleteContentBackward')
    expect(result.text).toBe('')
    expect(result.state).toEqual(EMPTY_CURRENCY_INPUT_STATE)
  })

  it('shows 0 for an emptied integer before a fraction (row 48)', () => {
    const result = edit(state('1.25'), 2, 'deleteContentBackward')
    expect(result.text).toBe(intl('0.25', 'en-US', 'USD'))
    expect(result.selectionStart).toBe(1)
    expect(edit(result.state, 1, 'insertText', '3').state).toEqual(state('3.25'))
  })

  it('removes every significant position in a selection (row 49)', () => {
    const value = state('12.34')
    expect(edit(value, [2, 5], 'deleteContentBackward').state).toEqual(state('14'))
    const currency = edit(value, [0, 1], 'deleteContentBackward')
    expect(currency.state).toEqual(value)
    expect(currency.selectionStart).toBe(0)
    expect(currency.selectionEnd).toBe(0)
  })

  it('deletes words within the integer or the fraction and lines to either end (row 50)', () => {
    const value = state('1234.56')
    const text = focusedText(value)
    expect(edit(value, text.length, 'deleteWordBackward').state).toEqual(state('1234.'))
    expect(edit(value, after(text, '.'), 'deleteWordBackward').state).toEqual(state('.56'))
    expect(edit(value, text.indexOf('.'), 'deleteWordForward').state).toEqual(state('1234.'))
    expect(edit(value, after(text, '3'), 'deleteSoftLineBackward').state).toEqual(state('4.56'))
  })

  it('replaces a selection with the inserted digit (row 51)', () => {
    const value = state('1234')
    const result = edit(value, [3, 6], 'insertText', '9')
    expect(result.state).toEqual(state('19'))
    expect(result.selectionStart).toBe(after(result.text, '9'))
  })

  it('inserts pasted digits and replaces the value with a pasted amount (row 59)', () => {
    const value = state('1234')
    const digits = edit(value, after('$1,234', '2'), 'insertFromPaste', '56')
    expect(digits.state).toEqual(state('125634'))
    expect(digits.selectionStart).toBe(after(digits.text, '6'))
    const amount = edit(state('99'), 2, 'insertFromPaste', '1,000.00')
    expect(amount.state).toEqual(state('1000.00'))
    const invalid = edit(state('99'), 2, 'insertFromPaste', 'abc')
    expect(invalid.rejected).toBe(true)
    expect(invalid.attempted).toBe('$9abc9')
  })
})

describe('decimal arithmetic', () => {
  it('canonicalizes a decimal string', () => {
    expect(canonicalizeDecimal(' 12.50 ')).toBe('12.5')
    expect(canonicalizeDecimal('007')).toBe('7')
    expect(canonicalizeDecimal('.5')).toBe('0.5')
  })

  it('canonicalizes -0 to 0', () => {
    expect(canonicalizeDecimal('-0')).toBe('0')
    expect(canonicalizeDecimal('-0.00')).toBe('0')
  })

  it('applies exponents exactly', () => {
    expect(canonicalizeDecimal('1e3')).toBe('1000')
    expect(canonicalizeDecimal('1.25E-3')).toBe('0.00125')
  })

  it('returns null for text that is not a decimal', () => {
    expect(canonicalizeDecimal('abc')).toBe(null)
    expect(canonicalizeDecimal('1.2.3')).toBe(null)
    expect(canonicalizeDecimal('Infinity')).toBe(null)
    expect(canonicalizeDecimal('')).toBe(null)
  })

  it('compares exactly past double precision', () => {
    expect(compareDecimal('9007199254740993', '9007199254740992')).toBe(1)
    expect(compareDecimal('-1.5', '-1.25')).toBe(-1)
    expect(compareDecimal('12.5', '12.5')).toBe(0)
  })

  it.each([
    'ceil',
    'floor',
    'expand',
    'trunc',
    'halfCeil',
    'halfFloor',
    'halfExpand',
    'halfTrunc',
    'halfEven',
  ] as CurrencyInputRoundingMode[])('rounds with %s as Intl shows it', (roundingMode) => {
    for (const value of ['2.345', '2.355', '-2.345', '-2.355', '2.341', '-2.349', '0.005']) {
      const options = { maximumFractionDigits: 2, minimumFractionDigits: 0, roundingMode }
      const shown = new Intl.NumberFormat('en-US', options as Intl.NumberFormatOptions).format(
        value as unknown as number,
      )
      const rounded = roundDecimal(value, 2, roundingMode)
      expect(
        new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
          rounded as unknown as number,
        ),
      ).toBe(shown.replace(/^-0$/, '0'))
    }
  })

  it('writes the bound as the neighbouring double when only the exact comparison sees the value outside', () => {
    expect(getCurrencyInputRangeAttributes('9007199254740993', null, '9007199254740992')).toEqual({
      min: undefined,
      max: '9007199254740991',
    })
    expect(getCurrencyInputRangeAttributes('9007199254740992', null, '9007199254740992')).toEqual({
      min: undefined,
      max: '9007199254740992',
    })
    expect(getCurrencyInputRangeAttributes('0.5', '1', null)).toEqual({ min: '1', max: undefined })
  })
})

describe('inputmode', () => {
  const base = { connected: true, maximumFractionDigits: 2 }

  it('gives text on iOS when negatives are allowed, else decimal or numeric', () => {
    expect(
      getCurrencyInputMode({ ...base, ios: true, android: false, negativesAllowed: true }),
    ).toBe('text')
    expect(
      getCurrencyInputMode({ ...base, ios: true, android: false, negativesAllowed: false }),
    ).toBe('decimal')
    expect(
      getCurrencyInputMode({
        ...base,
        ios: true,
        android: false,
        negativesAllowed: false,
        maximumFractionDigits: 0,
      }),
    ).toBe('numeric')
  })

  it('gives numeric on Android when negatives are allowed', () => {
    expect(
      getCurrencyInputMode({ ...base, ios: false, android: true, negativesAllowed: true }),
    ).toBe('numeric')
    expect(
      getCurrencyInputMode({ ...base, ios: false, android: true, negativesAllowed: false }),
    ).toBe('decimal')
  })

  it('gives decimal or numeric elsewhere and before the controller connects', () => {
    expect(
      getCurrencyInputMode({
        ...base,
        connected: false,
        ios: true,
        android: false,
        negativesAllowed: true,
      }),
    ).toBe('decimal')
    expect(
      getCurrencyInputMode({
        ...base,
        ios: false,
        android: false,
        negativesAllowed: true,
        maximumFractionDigits: 0,
      }),
    ).toBe('numeric')
  })
})

describe('blur and focus text', () => {
  it('removes a pending sign, a lone mark and the sign of zero on blur, and pads', () => {
    expect(getCurrencyInputBlurState({ negative: true, integer: '', fraction: null }, USD)).toEqual(
      EMPTY_CURRENCY_INPUT_STATE,
    )
    expect(getCurrencyInputBlurState({ negative: false, integer: '', fraction: '' }, USD)).toEqual(
      EMPTY_CURRENCY_INPUT_STATE,
    )
    expect(getCurrencyInputBlurState(state('0', true), USD)).toEqual(state('0.00'))
    expect(getCurrencyInputBlurState(state('12.5'), USD)).toEqual(state('12.50'))
  })

  it('keeps the padding of a value shown unfocused when focused', () => {
    const value = getCurrencyInputState('12.5', USD)
    expect(formatCurrencyInputText(value, USD).text).toBe(focusedText(value))
    expect(formatCurrencyInput('12.5', { currency: 'USD', locale: 'en-US' })).toBe(
      intl('12.5', 'en-US', 'USD'),
    )
  })

  it('maps the caret by significant position between the formatted and the plain text', () => {
    const value = state('1234.50')
    const from = formatCurrencyInputText(value, USD, { focused: true })
    const to = formatCurrencyInputText(value, USD, { focused: true, plain: true })
    expect(mapCurrencyInputCaret(after(from.text, '2'), from, to)).toBe(2)
    expect(mapCurrencyInputCaret(2, to, from)).toBe(after(from.text, '2'))
  })
})
