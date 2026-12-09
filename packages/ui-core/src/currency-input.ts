import { getHiddenInputStyle, handleHiddenInputInvalid } from './checked-control'
import { toAsciiDigits } from './dateField'
import { REASONS, createChangeEventDetails, createGenericEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { fieldValidityMapping } from './field'
import type { FieldRootState } from './field'
import { MASKED_INPUT_INSERT_TYPES } from './masked-input'
import {
  ANY_MINUS_DETECT_RE,
  ANY_PLUS_DETECT_RE,
  getAllFormatParts,
  getLocaleDigits,
  getNumberLocaleDetails,
  isNumeralChar,
  normalizeNumberText,
} from './number-parse'
import type { Props, StateAttributesMapping } from './props'
import { getFormatter } from './range'

export type CurrencyInputRoundingMode =
  | 'ceil'
  | 'floor'
  | 'expand'
  | 'trunc'
  | 'halfCeil'
  | 'halfFloor'
  | 'halfExpand'
  | 'halfTrunc'
  | 'halfEven'

export interface CurrencyInputFormat {
  currencyDisplay?: 'code' | 'symbol' | 'narrowSymbol' | 'name' | undefined
  currencySign?: 'standard' | 'accounting' | undefined
  useGrouping?: Intl.NumberFormatOptions['useGrouping'] | undefined
  minimumFractionDigits?: number | undefined
  maximumFractionDigits?: number | undefined
  roundingMode?: CurrencyInputRoundingMode | undefined
  numberingSystem?: string | undefined
}

export type CurrencyInputPlacement = 'inline' | 'outside'
export type CurrencyInputSide = 'inline-start' | 'inline-end'

export type CurrencyInputChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.formReset
  | typeof REASONS.none
export type CurrencyInputCommitEventReason = typeof REASONS.inputBlur | typeof REASONS.inputClear
export type CurrencyInputInvalidEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste

export interface CurrencyInputChangeEventDetails extends ChangeEventDetails<CurrencyInputChangeEventReason> {
  formattedValue: string
}

export interface CurrencyInputCommitEventDetails {
  reason: CurrencyInputCommitEventReason
  event: Event
}

export interface CurrencyInputInvalidEventDetails {
  reason: CurrencyInputInvalidEventReason
  event: Event
}

export function createCurrencyInputChangeDetails(
  reason: CurrencyInputChangeEventReason,
  event: Event | undefined,
  formattedValue: string,
): CurrencyInputChangeEventDetails {
  return createChangeEventDetails(reason, event, undefined, {
    formattedValue,
  }) as CurrencyInputChangeEventDetails
}

export function createCurrencyInputCommitDetails(
  reason: CurrencyInputCommitEventReason,
  event: Event | undefined,
) {
  return createGenericEventDetails(reason, event) as CurrencyInputCommitEventDetails
}

export function createCurrencyInputInvalidDetails(
  reason: CurrencyInputInvalidEventReason,
  event: Event | undefined,
) {
  return createGenericEventDetails(reason, event) as CurrencyInputInvalidEventDetails
}

export interface CurrencyInputRootState extends FieldRootState {
  value: string | null
  formattedValue: string
  currency: string
  negative: boolean
  readOnly: boolean
  required: boolean
}

export interface CurrencyInputSymbolState extends CurrencyInputRootState {
  side: CurrencyInputSide
  symbol: string
}

export const CURRENCY_MINOR_UNITS_PUBLISHED = '2026-09-17'

export const CURRENCY_MINOR_UNITS: Readonly<Record<string, number>> = {
  BIF: 0,
  CLP: 0,
  DJF: 0,
  GNF: 0,
  ISK: 0,
  JPY: 0,
  KMF: 0,
  KRW: 0,
  PYG: 0,
  RWF: 0,
  UGX: 0,
  UYI: 0,
  VND: 0,
  VUV: 0,
  XAF: 0,
  XOF: 0,
  XPF: 0,
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3,
  CLF: 4,
  UYW: 4,
}

export function isWellFormedCurrencyCode(currency: unknown): currency is string {
  return typeof currency === 'string' && /^[A-Za-z]{3}$/.test(currency)
}

export function getCurrencyFractionDigits(currency: string) {
  if (!isWellFormedCurrencyCode(currency)) {
    return 2
  }
  return CURRENCY_MINOR_UNITS[currency.toUpperCase()] ?? 2
}

export const CURRENCY_INPUT_NO_INPUT_WARNING =
  'CurrencyInput: `CurrencyInput.Root` has no `CurrencyInput.Input`, so the user cannot edit ' +
  'the amount and the form only receives its default. Render a `CurrencyInput.Input` inside the ' +
  'Root.'

export const CURRENCY_INPUT_CONTROLLED_WARNING =
  'CurrencyInput: `CurrencyInput.Root` was given a `value` without `onValueChange`, so every ' +
  'edit is undone. Pass `onValueChange` to update the value, `defaultValue` for an uncontrolled ' +
  'field, or `readOnly`.'

export const CURRENCY_INPUT_INLINE_SYMBOL_WARNING =
  'CurrencyInput: `CurrencyInput.Symbol` renders nothing while `currencyPlacement` is ' +
  '`"inline"`, since the Input already shows the currency. Pass `currencyPlacement="outside"` to ' +
  'the Root, or remove the Symbol.'

export function getCurrencyInputTypeWarning(type: unknown) {
  return (
    `CurrencyInput: \`type="${String(type)}"\` is not supported on \`CurrencyInput.Input\`, so ` +
    'it renders `type="text"`. Only `text` keeps the selection API that places the caret; ' +
    '`inputMode` chooses the keyboard.'
  )
}

export function getCurrencyInputInputPropWarning(names: readonly string[]) {
  return (
    `CurrencyInput: ${names.map((name) => `\`${name}\``).join(', ')} on \`CurrencyInput.Input\` ` +
    `${names.length === 1 ? 'is' : 'are'} not written, since the Root owns the value, the range ` +
    'and the form value. Pass them to `CurrencyInput.Root`.'
  )
}

export function getCurrencyInputCurrencyWarning(currency: unknown) {
  return (
    `CurrencyInput: the \`currency\` "${String(currency)}" of \`CurrencyInput.Root\` is not a ` +
    'well-formed ISO 4217 code, so ' +
    'the amount is formatted as a plain decimal with 2 fraction digits and no currency. Pass a ' +
    'three-letter code such as `USD`.'
  )
}

export function getCurrencyInputValueWarning(name: string, value: unknown) {
  if (typeof value === 'number') {
    return (
      `CurrencyInput: the \`${name}\` ${String(value)} of \`CurrencyInput.Root\` is a number, so ` +
      `it is read as the string "${String(value)}" and may already carry a floating-point ` +
      'error. Pass a decimal string such as `"12.50"`.'
    )
  }
  return (
    `CurrencyInput: the \`${name}\` ${JSON.stringify(value) ?? String(value)} of ` +
    '`CurrencyInput.Root` is not a decimal string or `null`, ' +
    'so it is read as `null`. Pass a decimal string such as `"12.50"`, or `null` for no amount.'
  )
}

export function getCurrencyInputBoundWarning(name: string, value: unknown) {
  return (
    `CurrencyInput: the \`${name}\` ${JSON.stringify(value) ?? String(value)} of ` +
    '`CurrencyInput.Root` is neither a decimal string nor a number, so it is ignored and the ' +
    'hidden input has no such bound. Pass a decimal string such as `"5000"`.'
  )
}

export function getCurrencyInputFractionDigitsWarning(name: string, value: unknown) {
  return (
    `CurrencyInput: \`format.${name}\` ${String(value)} of \`CurrencyInput.Root\` is not an ` +
    "integer from 0 to 100, so the currency's own fraction digits are used. Pass an integer " +
    'from 0 to 100.'
  )
}

export const CURRENCY_INPUT_FRACTION_RANGE_WARNING =
  'CurrencyInput: `format.minimumFractionDigits` of `CurrencyInput.Root` is above ' +
  '`format.maximumFractionDigits`, so it is lowered to the maximum. Pass a minimum at or below ' +
  'the maximum.'

export const CURRENCY_INPUT_ROOT_ONLY_PROPS = [
  'value',
  'defaultValue',
  'onValueChange',
  'name',
  'required',
  'disabled',
  'min',
  'max',
  'step',
  'pattern',
  'minLength',
  'maxLength',
] as const

export function getCurrencyInputMisplacedProps(props: Record<string, unknown>) {
  return CURRENCY_INPUT_ROOT_ONLY_PROPS.filter((name) => props[name] !== undefined)
}

const DECIMAL_LITERAL_RE = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/
const NON_DECIMAL_LITERAL_RE = /^0[xXoObB][\da-fA-F]+$/
const EXPONENT_LIMIT = 1000

function makeCanonical(negative: boolean, integer: string, fraction: string) {
  const int = integer.replace(/^0+(?=\d)/, '') || '0'
  const frac = fraction.replace(/0+$/, '')
  if (int === '0' && frac === '') {
    return '0'
  }
  return `${negative ? '-' : ''}${int}${frac ? `.${frac}` : ''}`
}

export function canonicalizeDecimal(input: string): string | null {
  const text = input.trim()
  if (text === '') {
    return null
  }
  if (NON_DECIMAL_LITERAL_RE.test(text)) {
    try {
      return BigInt(text).toString()
    } catch {
      return null
    }
  }
  const match = DECIMAL_LITERAL_RE.exec(text)
  if (!match) {
    return null
  }
  const [, sign, integerDigits, fractionDigits = '', exponentText] = match
  if (integerDigits === '' && fractionDigits === '') {
    return null
  }
  const exponent = exponentText ? Number(exponentText) : 0
  if (Math.abs(exponent) > EXPONENT_LIMIT) {
    return null
  }
  let digits = integerDigits + fractionDigits
  let point = integerDigits.length + exponent
  if (point < 0) {
    digits = '0'.repeat(-point) + digits
    point = 0
  } else if (point > digits.length) {
    digits += '0'.repeat(point - digits.length)
  }
  return makeCanonical(sign === '-', digits.slice(0, point), digits.slice(point))
}

interface DecimalParts {
  negative: boolean
  integer: string
  fraction: string
}

function splitDecimal(value: string): DecimalParts {
  const negative = value.startsWith('-')
  const body = negative ? value.slice(1) : value
  const [integer, fraction = ''] = body.split('.')
  return { negative, integer, fraction }
}

function compareMagnitude(a: DecimalParts, b: DecimalParts) {
  if (a.integer.length !== b.integer.length) {
    return a.integer.length < b.integer.length ? -1 : 1
  }
  if (a.integer !== b.integer) {
    return a.integer < b.integer ? -1 : 1
  }
  const length = Math.max(a.fraction.length, b.fraction.length)
  const fa = a.fraction.padEnd(length, '0')
  const fb = b.fraction.padEnd(length, '0')
  if (fa === fb) {
    return 0
  }
  return fa < fb ? -1 : 1
}

export function compareDecimal(a: string, b: string): -1 | 0 | 1 {
  const pa = splitDecimal(a)
  const pb = splitDecimal(b)
  if (pa.negative !== pb.negative) {
    return pa.negative ? -1 : 1
  }
  const magnitude = compareMagnitude(pa, pb)
  return (pa.negative ? -magnitude : magnitude) as -1 | 0 | 1
}

function incrementDigits(digits: string) {
  const chars = Array.from(digits)
  let index = chars.length - 1
  while (index >= 0) {
    if (chars[index] === '9') {
      chars[index] = '0'
      index -= 1
    } else {
      chars[index] = String(Number(chars[index]) + 1)
      return chars.join('')
    }
  }
  return `1${chars.join('')}`
}

export function roundDecimal(
  value: string,
  digits: number,
  roundingMode: CurrencyInputRoundingMode = 'halfExpand',
): string {
  const { negative, integer, fraction } = splitDecimal(value)
  if (fraction.length <= digits) {
    return value
  }
  const kept = integer + fraction.slice(0, digits)
  const rest = fraction.slice(digits)
  const restNonZero = /[1-9]/.test(rest)
  if (!restNonZero) {
    return makeCanonical(negative, integer, fraction.slice(0, digits))
  }
  const half = rest[0] === '5' && !/[1-9]/.test(rest.slice(1))
  const aboveHalf = rest[0] > '5' || (rest[0] === '5' && !half)
  const lastEven = Number(kept[kept.length - 1] ?? '0') % 2 === 0
  let up: boolean
  switch (roundingMode) {
    case 'ceil':
      up = !negative
      break
    case 'floor':
      up = negative
      break
    case 'expand':
      up = true
      break
    case 'trunc':
      up = false
      break
    case 'halfCeil':
      up = aboveHalf || (half && !negative)
      break
    case 'halfFloor':
      up = aboveHalf || (half && negative)
      break
    case 'halfTrunc':
      up = aboveHalf
      break
    case 'halfEven':
      up = aboveHalf || (half && !lastEven)
      break
    default:
      up = aboveHalf || half
  }
  const rounded = up ? incrementDigits(kept) : kept
  const point = rounded.length - digits
  return makeCanonical(negative, rounded.slice(0, point), rounded.slice(point))
}

function fractionLength(value: string) {
  const index = value.indexOf('.')
  return index === -1 ? 0 : value.length - index - 1
}

function nextDouble(value: number, direction: 1 | -1) {
  if (value === 0) {
    return direction * Number.MIN_VALUE
  }
  const buffer = new DataView(new ArrayBuffer(8))
  buffer.setFloat64(0, value)
  let bits = buffer.getBigUint64(0)
  bits += value > 0 === direction > 0 ? 1n : -1n
  buffer.setBigUint64(0, bits)
  return buffer.getFloat64(0)
}

export function getCurrencyInputRangeAttributes(
  value: string | null,
  min: string | null,
  max: string | null,
): { min: string | undefined; max: string | undefined } {
  const write = (bound: string | null, outside: -1 | 1) => {
    if (bound === null) {
      return undefined
    }
    if (value !== null && compareDecimal(value, bound) === outside) {
      const double = Number(bound)
      if (Number(value) === double) {
        return String(nextDouble(double, outside === 1 ? -1 : 1))
      }
    }
    return bound
  }
  return { min: write(min, -1), max: write(max, 1) }
}

export interface CurrencyInputFormatOptions {
  currency: string
  locale?: Intl.LocalesArgument | undefined
  format?: CurrencyInputFormat | undefined
  currencyPlacement?: CurrencyInputPlacement | undefined
}

export interface CurrencyInputAffix {
  prefix: string
  suffix: string
}

export interface CurrencyInputConfig {
  currency: string
  valid: boolean
  locale: Intl.LocalesArgument
  placement: CurrencyInputPlacement
  minimumFractionDigits: number
  maximumFractionDigits: number
  roundingMode: CurrencyInputRoundingMode
  decimal: string
  group: string
  digits: readonly string[]
  affixes: { positive: CurrencyInputAffix; negative: CurrencyInputAffix }
  symbol: string
  side: CurrencyInputSide
  accounting: boolean
  labels: readonly string[]
  options: Intl.NumberFormatOptions
  warnings: string[]
}

const CONFIG_LIMIT = 64
const configCache = new Map<string, CurrencyInputConfig>()

const MINUS = '−'

function isFractionDigitOption(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
}

function formatToParts(formatter: Intl.NumberFormat, value: string) {
  return formatter.formatToParts(value as unknown as number)
}

const NUMBER_PART_TYPES = new Set(['integer', 'group', 'decimal', 'fraction'])

function getAffix(
  parts: Intl.NumberFormatPart[],
  placement: CurrencyInputPlacement,
): CurrencyInputAffix {
  const kept = dropOutsideCurrency(parts, placement)
  const first = kept.findIndex((part) => NUMBER_PART_TYPES.has(part.type))
  let last = first
  kept.forEach((part, index) => {
    if (NUMBER_PART_TYPES.has(part.type)) {
      last = index
    }
  })
  return { prefix: partsText(kept.slice(0, first)), suffix: partsText(kept.slice(last + 1)) }
}

function partsText(list: Intl.NumberFormatPart[]) {
  return list.map((part) => (part.type === 'minusSign' ? MINUS : part.value)).join('')
}

function currencyText(parts: Intl.NumberFormatPart[]) {
  return parts.find((part) => part.type === 'currency')?.value ?? ''
}

function dropOutsideCurrency(
  parts: Intl.NumberFormatPart[],
  placement: CurrencyInputPlacement,
): Intl.NumberFormatPart[] {
  if (placement !== 'outside') {
    return parts
  }
  const index = parts.findIndex((part) => part.type === 'currency')
  if (index === -1) {
    return parts
  }
  const firstNumber = parts.findIndex((part) => NUMBER_PART_TYPES.has(part.type))
  const before = index < firstNumber
  const neighbour = before ? index + 1 : index - 1
  const spaces = parts[neighbour]
  const dropSpace =
    spaces !== undefined && spaces.type === 'literal' && /^\p{Zs}+$/u.test(spaces.value)
  return parts.filter((_, at) => at !== index && !(dropSpace && at === neighbour))
}

export function getCurrencyInputConfig(options: CurrencyInputFormatOptions): CurrencyInputConfig {
  const format = options.format ?? {}
  const placement = options.currencyPlacement ?? 'inline'
  const key = JSON.stringify({
    currency: options.currency,
    locale: Array.isArray(options.locale)
      ? options.locale.map(String)
      : options.locale == null
        ? null
        : String(options.locale),
    format,
    placement,
  })
  const cached = configCache.get(key)
  if (cached) {
    return cached
  }
  const warnings: string[] = []
  const valid = isWellFormedCurrencyCode(options.currency)
  if (!valid) {
    warnings.push(getCurrencyInputCurrencyWarning(options.currency))
  }
  const currency = valid ? options.currency.toUpperCase() : ''
  const currencyDigits = getCurrencyFractionDigits(currency)
  let maximumFractionDigits = currencyDigits
  if (format.maximumFractionDigits !== undefined) {
    if (isFractionDigitOption(format.maximumFractionDigits)) {
      maximumFractionDigits = format.maximumFractionDigits
    } else {
      warnings.push(
        getCurrencyInputFractionDigitsWarning(
          'maximumFractionDigits',
          format.maximumFractionDigits,
        ),
      )
    }
  }
  let minimumFractionDigits = Math.min(currencyDigits, maximumFractionDigits)
  if (format.minimumFractionDigits !== undefined) {
    if (isFractionDigitOption(format.minimumFractionDigits)) {
      minimumFractionDigits = format.minimumFractionDigits
      if (minimumFractionDigits > maximumFractionDigits) {
        warnings.push(CURRENCY_INPUT_FRACTION_RANGE_WARNING)
        minimumFractionDigits = maximumFractionDigits
      }
    } else {
      warnings.push(
        getCurrencyInputFractionDigitsWarning(
          'minimumFractionDigits',
          format.minimumFractionDigits,
        ),
      )
    }
  }
  const accounting = valid && format.currencySign === 'accounting'
  const base: Intl.NumberFormatOptions = {
    useGrouping: format.useGrouping,
    numberingSystem: format.numberingSystem,
    minimumFractionDigits,
    maximumFractionDigits,
  }
  const formatOptions: Intl.NumberFormatOptions = valid
    ? {
        ...base,
        style: 'currency',
        currency,
        currencyDisplay: format.currencyDisplay,
        currencySign: 'standard',
      }
    : base
  const locale = options.locale
  const formatter = getFormatter(locale, formatOptions)
  const details = getNumberLocaleDetails(locale, formatOptions)
  const positiveParts = formatToParts(formatter, '1')
  const negativeParts = formatToParts(formatter, '-1')
  const currencyPart = positiveParts.find((part) => part.type === 'currency')
  const firstNumber = positiveParts.findIndex((part) => NUMBER_PART_TYPES.has(part.type))
  const currencyIndex = positiveParts.findIndex((part) => part.type === 'currency')
  const labels = valid
    ? Array.from(
        new Set(
          getAllFormatParts(locale, formatOptions)
            .filter((part) => part.type === 'currency')
            .map((part) => part.value.replace(/\p{Cf}/gu, '')),
        ),
      ).sort((a, b) => b.length - a.length)
    : []
  const config: CurrencyInputConfig = {
    currency,
    valid,
    locale,
    placement,
    minimumFractionDigits,
    maximumFractionDigits,
    roundingMode: format.roundingMode ?? 'halfExpand',
    decimal: details.decimal ?? '.',
    group: details.group ?? ',',
    digits: getLocaleDigits(locale, { numberingSystem: format.numberingSystem }),
    affixes: {
      positive: getAffix(positiveParts, placement),
      negative: getAffix(negativeParts, placement),
    },
    symbol: currencyPart?.value ?? '',
    side: currencyIndex !== -1 && currencyIndex > firstNumber ? 'inline-end' : 'inline-start',
    accounting,
    labels,
    options: formatOptions,
    warnings,
  }
  if (configCache.size >= CONFIG_LIMIT) {
    configCache.clear()
  }
  configCache.set(key, config)
  return config
}

export interface CurrencyInputState {
  negative: boolean
  integer: string
  fraction: string | null
}

export const EMPTY_CURRENCY_INPUT_STATE: CurrencyInputState = {
  negative: false,
  integer: '',
  fraction: null,
}

export const CURRENCY_INPUT_INTEGER_LIMIT = 300

function hasDigits(state: CurrencyInputState) {
  return state.integer !== '' || (state.fraction !== null && state.fraction !== '')
}

export function getCurrencyInputValue(state: CurrencyInputState): string | null {
  if (!hasDigits(state)) {
    return null
  }
  return makeCanonical(state.negative, state.integer, state.fraction ?? '')
}

function padFixed(state: CurrencyInputState, config: CurrencyInputConfig): CurrencyInputState {
  const max = config.maximumFractionDigits
  if (!hasDigits(state)) {
    return state
  }
  const fraction = (state.fraction ?? '').padEnd(max, '0')
  return { negative: state.negative, integer: state.integer === '0' ? '' : state.integer, fraction }
}

export function getCurrencyInputState(
  value: string | null,
  config: CurrencyInputConfig,
  options: { fixedDecimalEntry?: boolean | undefined } = {},
): CurrencyInputState {
  if (value === null) {
    return EMPTY_CURRENCY_INPUT_STATE
  }
  const { negative, integer, fraction } = splitDecimal(value)
  const min = config.minimumFractionDigits
  let shown: string | null = fraction.padEnd(min, '0')
  if (shown === '') {
    shown = null
  }
  const state = { negative, integer, fraction: shown }
  if (options.fixedDecimalEntry && config.maximumFractionDigits > 0) {
    return padFixed(state, config)
  }
  return state
}

export function getCurrencyInputBlurState(
  state: CurrencyInputState,
  config: CurrencyInputConfig,
): CurrencyInputState {
  if (!hasDigits(state)) {
    return EMPTY_CURRENCY_INPUT_STATE
  }
  const value = getCurrencyInputValue(state)
  const negative = value !== null && value.startsWith('-')
  const min = config.minimumFractionDigits
  let fraction = state.fraction
  if (fraction !== null && fraction.length < min) {
    fraction = fraction.padEnd(min, '0')
  } else if (fraction === null && min > 0) {
    fraction = '0'.repeat(min)
  }
  if (fraction === '') {
    fraction = null
  }
  return { negative, integer: state.integer, fraction }
}

export type CurrencyInputPositionType = 'sign' | 'digit' | 'mark'

export interface CurrencyInputPosition {
  type: CurrencyInputPositionType
  start: number
  end: number
}

export interface CurrencyInputText {
  text: string
  positions: CurrencyInputPosition[]
  sequence: CurrencyInputPosition[]
  sign: CurrencyInputPosition | null
  zero: CurrencyInputPosition | null
  groups: CurrencyInputPosition[]
  symbol: string
  side: CurrencyInputSide
}

export interface CurrencyInputTextOptions {
  focused?: boolean | undefined
  plain?: boolean | undefined
}

class TextBuilder {
  text = ''
  positions: CurrencyInputPosition[] = []
  zero: CurrencyInputPosition | null = null
  groups: CurrencyInputPosition[] = []

  add(value: string, type?: CurrencyInputPositionType | 'zero' | 'group') {
    const start = this.text.length
    this.text += value
    const position = { start, end: this.text.length }
    if (type === 'zero') {
      this.zero = { type: 'digit', ...position }
    } else if (type === 'group') {
      this.groups.push({ type: 'digit', ...position })
    } else if (type) {
      this.positions.push({ type, ...position })
    }
  }

  result(symbol: string, side: CurrencyInputSide): CurrencyInputText {
    return {
      text: this.text,
      positions: this.positions,
      sequence: this.positions.filter((position) => position.type !== 'sign'),
      sign: this.positions.find((position) => position.type === 'sign') ?? null,
      zero: this.zero,
      groups: this.groups,
      symbol,
      side,
    }
  }
}

function localeDigit(config: CurrencyInputConfig, digit: string) {
  return config.digits[Number(digit)] ?? digit
}

export function formatCurrencyInputText(
  state: CurrencyInputState,
  config: CurrencyInputConfig,
  options: CurrencyInputTextOptions = {},
): CurrencyInputText {
  const focused = options.focused ?? false
  const builder = new TextBuilder()
  const shown = focused ? state : getCurrencyInputBlurState(state, config)
  const shownFraction = shown.fraction
  if (!hasDigits(shown) && shownFraction === null) {
    if (shown.negative) {
      builder.add(MINUS, 'sign')
    }
    return builder.result(config.symbol, config.side)
  }
  const number = `${shown.negative ? '-' : ''}${shown.integer || '0'}${
    shownFraction ? `.${shownFraction}` : ''
  }`
  if (options.plain) {
    if (shown.negative) {
      builder.add(MINUS, 'sign')
    }
    addNumber(builder, shown, shownFraction, config, Array.from(shown.integer), [])
    return builder.result(config.symbol, config.side)
  }
  const accounting = config.accounting && !focused
  const formatter = getFormatter(
    config.locale,
    accounting ? { ...config.options, currencySign: 'accounting' } : config.options,
  )
  const allParts = formatToParts(formatter, number)
  const parts = dropOutsideCurrency(allParts, config.placement)
  const firstNumber = parts.findIndex((part) => NUMBER_PART_TYPES.has(part.type))
  let lastNumber = firstNumber
  parts.forEach((part, index) => {
    if (NUMBER_PART_TYPES.has(part.type)) {
      lastNumber = index
    }
  })
  const negativeSign = shown.negative
  let signAdded = false
  parts.forEach((part, index) => {
    if (index === firstNumber) {
      const integerParts = parts
        .slice(firstNumber, lastNumber + 1)
        .filter((item) => item.type === 'integer' || item.type === 'group')
      addNumber(builder, shown, shownFraction, config, null, integerParts)
      return
    }
    if (index > firstNumber && index <= lastNumber) {
      return
    }
    if (part.type === 'minusSign') {
      builder.add(MINUS, negativeSign ? 'sign' : undefined)
      signAdded = true
      return
    }
    if (
      accounting &&
      negativeSign &&
      !signAdded &&
      part.type === 'literal' &&
      part.value.includes('(')
    ) {
      builder.add(part.value, 'sign')
      signAdded = true
      return
    }
    builder.add(part.value)
  })
  const currencyIndex = allParts.findIndex((part) => part.type === 'currency')
  const allFirst = allParts.findIndex((part) => NUMBER_PART_TYPES.has(part.type))
  return builder.result(
    config.valid ? currencyText(allParts) : '',
    currencyIndex !== -1 && currencyIndex > allFirst ? 'inline-end' : 'inline-start',
  )
}

function addNumber(
  builder: TextBuilder,
  state: CurrencyInputState,
  fraction: string | null,
  config: CurrencyInputConfig,
  plainDigits: string[] | null,
  integerParts: Intl.NumberFormatPart[],
) {
  if (state.integer === '') {
    builder.add(localeDigit(config, '0'), 'zero')
  } else if (plainDigits) {
    for (const digit of plainDigits) {
      builder.add(localeDigit(config, digit), 'digit')
    }
  } else {
    for (const part of integerParts) {
      if (part.type === 'group') {
        builder.add(part.value, 'group')
      } else {
        for (const char of Array.from(part.value)) {
          builder.add(char, 'digit')
        }
      }
    }
  }
  if (fraction !== null) {
    builder.add(config.decimal, 'mark')
    for (const digit of Array.from(fraction)) {
      builder.add(localeDigit(config, digit), 'digit')
    }
  }
}

function caretAt(formatted: CurrencyInputText, count: number) {
  const { sequence } = formatted
  if (count <= 0) {
    if (formatted.zero && (!sequence[0] || formatted.zero.start < sequence[0].start)) {
      return formatted.zero.start
    }
    if (sequence[0]) {
      return sequence[0].start
    }
    return formatted.sign ? formatted.sign.end : formatted.text.length
  }
  return sequence[Math.min(count, sequence.length) - 1]?.end ?? formatted.text.length
}

function countBefore(formatted: CurrencyInputText, offset: number) {
  return formatted.sequence.filter((position) => position.end <= offset).length
}

export function mapCurrencyInputCaret(
  offset: number,
  from: CurrencyInputText,
  to: CurrencyInputText,
) {
  return caretAt(to, countBefore(from, offset))
}

const DECIMAL_KEYS = ['.', ',', '٫', '．']
const GROUP_LIKE_RE = /[\p{Zs}'’٬，]/u
const APOSTROPHE_RE = /['’]/

function toDigit(char: string, config: CurrencyInputConfig) {
  const index = config.digits.indexOf(char)
  if (index !== -1) {
    return String(index)
  }
  if (/^\p{Nd}$/u.test(char) || /^[０-９]$/.test(char)) {
    return toAsciiDigits(char)
  }
  return null
}

function isGroupChar(char: string, config: CurrencyInputConfig) {
  const { group } = config
  if (char === group) {
    return true
  }
  if (/\p{Zs}/u.test(char)) {
    return true
  }
  return APOSTROPHE_RE.test(group) && APOSTROPHE_RE.test(char)
}

function removeLabels(text: string, config: CurrencyInputConfig) {
  let result = text
  for (const label of config.labels) {
    if (label) {
      result = result.replaceAll(label, '')
    }
  }
  return result
}

function stripLeadingZeros(integer: string) {
  return integer.replace(/^0+(?=\d)/, '')
}

export interface CurrencyInputRead {
  state: CurrencyInputState | null
  rejected: boolean
}

export function readCurrencyInputText(
  text: string,
  config: CurrencyInputConfig,
): CurrencyInputRead {
  const chars = Array.from(removeLabels(text, config).replace(/\p{Cf}/gu, ''))
  let rejected = false
  let negative = false
  let seenDigit = false
  const localeMarks = chars.filter((char) => char === config.decimal).length
  const otherMarks = chars.filter(
    (char) => char !== config.decimal && DECIMAL_KEYS.includes(char) && !isGroupChar(char, config),
  )
  if (localeMarks > 1 || (localeMarks === 0 && otherMarks.length > 1)) {
    return { state: null, rejected: true }
  }
  const markChar = localeMarks === 1 ? config.decimal : (otherMarks[0] ?? null)
  let integer = ''
  let fraction: string | null = null
  for (const char of chars) {
    const digit = toDigit(char, config)
    if (digit !== null) {
      seenDigit = true
      if (fraction === null) {
        integer += digit
      } else {
        fraction += digit
      }
      continue
    }
    if (isGroupChar(char, config)) {
      continue
    }
    if (ANY_MINUS_DETECT_RE.test(char)) {
      negative = true
      continue
    }
    if (ANY_PLUS_DETECT_RE.test(char)) {
      continue
    }
    if (config.accounting && (char === '(' || char === ')')) {
      if (char === '(' && !seenDigit) {
        negative = true
      }
      continue
    }
    if (char === markChar && fraction === null) {
      fraction = ''
      continue
    }
    rejected = true
  }
  if (fraction !== null && config.maximumFractionDigits === 0) {
    return { state: null, rejected: true }
  }
  if (
    (fraction !== null && fraction.length > config.maximumFractionDigits) ||
    integer.length > CURRENCY_INPUT_INTEGER_LIMIT
  ) {
    return { state: null, rejected: true }
  }
  return { state: { negative, integer: stripLeadingZeros(integer), fraction }, rejected }
}

const FOREIGN_LABEL_RE =
  /[\p{L}\p{M}]*\p{Sc}[\p{L}\p{M}\p{Sc}]*|(?<![\p{L}\p{M}])[A-Z]{3}(?![\p{L}\p{M}])/gu
const PASTE_BODY_RE = /^[\d.,٫．\p{Zs}'’٬，]*$/u
const PASTE_GROUP_RE = /[\p{Zs}'’٬，]/u

function validGrouping(groups: string[]) {
  if (groups.length === 1) {
    return true
  }
  const [first, ...rest] = groups
  const last = rest.pop()!
  if (first.length < 1 || first.length > 3 || last.length !== 3) {
    return false
  }
  return rest.every((group) => group.length === 2 || group.length === 3)
}

export function parseCurrencyInputText(text: string, config: CurrencyInputConfig): string | null {
  const stripped = text.replace(FOREIGN_LABEL_RE, '')
  const normalized = normalizeNumberText(
    stripped,
    config.locale,
    config.accounting ? { ...config.options, currencySign: 'accounting' } : config.options,
  )
  if (!normalized || normalized.percent || normalized.permille) {
    return null
  }
  let body = normalized.body.trim()
  if (config.accounting && body.endsWith(')')) {
    body = body.slice(0, -1).trim()
  }
  if (!PASTE_BODY_RE.test(body) || !/\d/.test(body)) {
    return null
  }
  const explicit = Array.from(body).filter((char) => char === '٫' || char === '．')
  let markIndex = -1
  if (explicit.length > 1) {
    return null
  }
  if (explicit.length === 1) {
    markIndex = Math.max(body.indexOf('٫'), body.indexOf('．'))
  } else {
    const dots = Array.from(body.matchAll(/\./g)).map((match) => match.index)
    const commas = Array.from(body.matchAll(/,/g)).map((match) => match.index)
    if (dots.length > 0 && commas.length > 0) {
      const lastDot = dots[dots.length - 1]
      const lastComma = commas[commas.length - 1]
      const markIsDot = lastDot > lastComma
      if ((markIsDot ? dots : commas).length > 1) {
        return null
      }
      markIndex = markIsDot ? lastDot : lastComma
    } else {
      const found = dots.length > 0 ? dots : commas
      if (found.length === 1) {
        const after = body.slice(found[0] + 1)
        const grouping = /^\d{3}$/.test(after) && 3 > config.maximumFractionDigits
        if (!grouping) {
          markIndex = found[0]
        }
      }
    }
  }
  const integerText = markIndex === -1 ? body : body.slice(0, markIndex)
  const fractionText = markIndex === -1 ? '' : body.slice(markIndex + 1)
  if (!/^\d*$/.test(fractionText)) {
    return null
  }
  const groups = integerText.split(/[.,\p{Zs}'’٬，]/u)
  if (groups.some((group) => !/^\d*$/.test(group))) {
    return null
  }
  if (PASTE_GROUP_RE.test(integerText) || /[.,]/.test(integerText)) {
    if (groups.some((group) => group === '') || !validGrouping(groups)) {
      return null
    }
  }
  const integer = groups.join('')
  if (integer === '' && fractionText === '') {
    return null
  }
  const max = config.maximumFractionDigits
  let fraction = fractionText
  if (fraction.length > max) {
    if (/[1-9]/.test(fraction.slice(max))) {
      return null
    }
    fraction = fraction.slice(0, max)
  }
  if (stripLeadingZeros(integer).length > CURRENCY_INPUT_INTEGER_LIMIT) {
    return null
  }
  return makeCanonical(normalized.negative, integer, fraction)
}

export interface CurrencyInputEditOptions {
  text: string
  selectionStart: number
  selectionEnd: number
  inputType: string
  data: string | null | undefined
  state: CurrencyInputState
  config: CurrencyInputConfig
  negativesAllowed: boolean
  fixedDecimalEntry?: boolean | undefined
  plain?: boolean | undefined
}

export interface CurrencyInputEdit {
  state: CurrencyInputState
  text: string
  selectionStart: number
  selectionEnd: number
  rejected: boolean
  attempted: string
}

interface Sequence {
  negative: boolean
  integer: string[]
  mark: boolean
  fraction: string[]
}

function toSequence(state: CurrencyInputState): Sequence {
  return {
    negative: state.negative,
    integer: Array.from(state.integer),
    mark: state.fraction !== null,
    fraction: Array.from(state.fraction ?? ''),
  }
}

function fromSequence(sequence: Sequence): CurrencyInputState {
  const state: CurrencyInputState = {
    negative: sequence.negative,
    integer: sequence.integer.join(''),
    fraction: sequence.mark ? sequence.fraction.join('') : null,
  }
  return hasDigits(state) || state.fraction !== null || state.negative
    ? state
    : EMPTY_CURRENCY_INPUT_STATE
}

function removeRange(sequence: Sequence, from: number, to: number): Sequence {
  const n = sequence.integer.length
  const integer = sequence.integer.filter((_, index) => index < from || index >= to)
  const markRemoved = sequence.mark && n >= from && n < to
  const fraction = sequence.fraction.filter((_, index) => {
    const at = n + 1 + index
    return at < from || at >= to
  })
  if (markRemoved) {
    return {
      negative: sequence.negative,
      integer: [...integer, ...fraction],
      mark: false,
      fraction: [],
    }
  }
  return { negative: sequence.negative, integer, mark: sequence.mark, fraction }
}

function trimSequence(sequence: Sequence, caret: number) {
  let zeros = 0
  while (zeros < sequence.integer.length - 1 && sequence.integer[zeros] === '0') {
    zeros += 1
  }
  if (zeros === 0) {
    return { sequence, caret }
  }
  return {
    sequence: { ...sequence, integer: sequence.integer.slice(zeros) },
    caret: caret - Math.min(zeros, caret),
  }
}

function getDecimalKey(char: string, config: CurrencyInputConfig) {
  return DECIMAL_KEYS.includes(char) || char === config.decimal
}

function getDigit(char: string, config: CurrencyInputConfig) {
  return toDigit(char, config)
}

type Step =
  | { kind: 'state'; sequence: Sequence; caret: number }
  | { kind: 'consumed'; caret: number; moveGroup: boolean }
  | { kind: 'rejected' }

function insertChar(
  sequence: Sequence,
  caret: number,
  char: string,
  options: CurrencyInputEditOptions,
): Step {
  const { config } = options
  const max = config.maximumFractionDigits
  const n = sequence.integer.length
  const digit = getDigit(char, config)
  if (digit !== null) {
    if (caret <= n) {
      if (sequence.integer.length === 1 && sequence.integer[0] === '0' && caret <= 1) {
        if (digit === '0') {
          return { kind: 'consumed', caret, moveGroup: false }
        }
        return { kind: 'state', sequence: { ...sequence, integer: [digit] }, caret: 1 }
      }
      if (digit === '0' && caret === 0 && n > 0) {
        return { kind: 'consumed', caret, moveGroup: false }
      }
      if (n + 1 > CURRENCY_INPUT_INTEGER_LIMIT) {
        return { kind: 'rejected' }
      }
      const integer = [...sequence.integer]
      integer.splice(caret, 0, digit)
      return { kind: 'state', sequence: { ...sequence, integer }, caret: caret + 1 }
    }
    if (sequence.fraction.length >= max) {
      return { kind: 'rejected' }
    }
    const fraction = [...sequence.fraction]
    fraction.splice(caret - n - 1, 0, digit)
    return { kind: 'state', sequence: { ...sequence, fraction }, caret: caret + 1 }
  }
  if (getDecimalKey(char, config)) {
    if (max === 0) {
      return { kind: 'rejected' }
    }
    if (sequence.mark) {
      return { kind: 'consumed', caret: caret <= n ? n + 1 : caret, moveGroup: false }
    }
    const integer = sequence.integer.slice(0, caret)
    const fraction = sequence.integer.slice(caret)
    if (fraction.length > max) {
      return { kind: 'rejected' }
    }
    return {
      kind: 'state',
      sequence: { negative: sequence.negative, integer, mark: true, fraction },
      caret: integer.length + 1,
    }
  }
  return signOrOther(sequence, caret, char, options)
}

function signOrOther(
  sequence: Sequence,
  caret: number,
  char: string,
  options: CurrencyInputEditOptions,
): Step {
  const { config, negativesAllowed } = options
  const toggles = ANY_MINUS_DETECT_RE.test(char) || (config.accounting && char === '(')
  if (toggles) {
    if (!negativesAllowed) {
      return { kind: 'rejected' }
    }
    return { kind: 'state', sequence: { ...sequence, negative: !sequence.negative }, caret }
  }
  if (ANY_PLUS_DETECT_RE.test(char)) {
    return { kind: 'state', sequence: { ...sequence, negative: false }, caret }
  }
  if (config.accounting && char === ')') {
    return { kind: 'consumed', caret, moveGroup: false }
  }
  if (
    (char === config.group || GROUP_LIKE_RE.test(char)) &&
    !getDecimalKey(char, config) &&
    char !== '(' &&
    char !== ')'
  ) {
    return { kind: 'consumed', caret, moveGroup: true }
  }
  if (config.valid && config.symbol.includes(char) && !isNumeralChar(char)) {
    return { kind: 'consumed', caret, moveGroup: false }
  }
  return { kind: 'rejected' }
}

function isAllDigits(data: string, config: CurrencyInputConfig) {
  const chars = Array.from(data)
  return chars.length > 0 && chars.every((char) => getDigit(char, config) !== null)
}

function selectionRange(formatted: CurrencyInputText, start: number, end: number) {
  const from = formatted.sequence.filter((position) => position.end <= start).length
  const to = formatted.sequence.filter((position) => position.start < end).length
  const sign = formatted.sign
  const signInside = sign !== null && start !== end && sign.start < end && sign.end > start
  return { from, to: Math.max(from, to), signInside }
}

function finish(
  state: CurrencyInputState,
  caret: number,
  options: CurrencyInputEditOptions,
): CurrencyInputEdit {
  const formatted = formatCurrencyInputText(state, options.config, {
    focused: true,
    plain: options.plain,
  })
  const offset =
    !hasDigits(state) && state.fraction === null ? formatted.text.length : caretAt(formatted, caret)
  return {
    state,
    text: formatted.text,
    selectionStart: offset,
    selectionEnd: offset,
    rejected: false,
    attempted: formatted.text,
  }
}

function emptyIfNoDigits(sequence: Sequence): Sequence | null {
  return sequence.integer.length + sequence.fraction.length === 0 ? null : sequence
}

export function getCurrencyInputEdit(options: CurrencyInputEditOptions): CurrencyInputEdit | null {
  const { config, inputType, text, selectionStart, selectionEnd } = options
  const fixed = Boolean(options.fixedDecimalEntry) && config.maximumFractionDigits > 0
  const textOptions = { focused: true, plain: options.plain }
  let state = options.state
  let formatted = formatCurrencyInputText(state, config, textOptions)
  if (formatted.text !== text) {
    const read = readCurrencyInputText(text, config)
    if (read.state) {
      state = read.state
      formatted = formatCurrencyInputText(state, config, textOptions)
    }
  }
  if (fixed) {
    state = padFixed(state, config)
    formatted = formatCurrencyInputText(state, config, textOptions)
  }
  const unchanged = (start = selectionStart, end = selectionEnd): CurrencyInputEdit => ({
    state,
    text: formatted.text,
    selectionStart: start,
    selectionEnd: end,
    rejected: false,
    attempted: formatted.text,
  })
  const data = options.data ?? ''
  const attempted = text.slice(0, selectionStart) + data + text.slice(selectionEnd)
  const rejected = (): CurrencyInputEdit => ({
    state,
    text: formatted.text,
    selectionStart,
    selectionEnd,
    rejected: true,
    attempted,
  })
  const collapsed = selectionStart === selectionEnd
  const range = selectionRange(formatted, selectionStart, selectionEnd)

  if (MASKED_INPUT_INSERT_TYPES.has(inputType)) {
    const paste = inputType === 'insertFromPaste' || inputType === 'insertFromDrop'
    if (paste && (fixed || !isAllDigits(data, config))) {
      const value = parseCurrencyInputText(data, config)
      if (value === null) {
        return rejected()
      }
      const next = getCurrencyInputState(value, config, { fixedDecimalEntry: fixed })
      return finish(next, Number.POSITIVE_INFINITY, options)
    }
    if (data === '') {
      return null
    }
    if (fixed) {
      return fixedInsert(state, formatted, range, data, options, rejected, unchanged)
    }
    let sequence = toSequence(state)
    let caret = range.from
    let removed = false
    if (!collapsed) {
      if (range.signInside) {
        sequence = { ...sequence, negative: false }
      }
      if (range.from !== range.to || range.signInside) {
        sequence = removeRange(sequence, range.from, range.to)
        removed = true
      }
    }
    let changed = removed
    let consumedCaret: number | null = null
    let moveGroup = false
    for (const char of Array.from(data)) {
      const step = insertChar(sequence, caret, char, options)
      if (step.kind === 'rejected') {
        return rejected()
      }
      if (step.kind === 'consumed') {
        consumedCaret = step.caret
        moveGroup = step.moveGroup
        caret = step.caret
        continue
      }
      const trimmed = trimSequence(step.sequence, step.caret)
      sequence = trimmed.sequence
      caret = trimmed.caret
      changed = true
    }
    if (!changed) {
      if (consumedCaret === null) {
        return unchanged()
      }
      if (moveGroup && collapsed) {
        const group = formatted.groups.find((item) => item.start === selectionStart)
        return group ? unchanged(group.end, group.end) : unchanged()
      }
      if (consumedCaret !== range.from) {
        const offset = caretAt(formatted, consumedCaret)
        return unchanged(offset, offset)
      }
      return collapsed ? unchanged() : unchanged(selectionStart, selectionStart)
    }
    return finish(fromSequence(sequence), caret, options)
  }

  if (!inputType.startsWith('delete')) {
    return null
  }
  if (fixed) {
    return fixedDelete(state, formatted, range, options, unchanged)
  }
  let sequence = toSequence(state)
  const n = sequence.integer.length
  const total = n + (sequence.mark ? 1 : 0) + sequence.fraction.length
  let from = range.from
  let to = range.to
  let signRemoved = range.signInside
  let caret = range.from
  if (collapsed) {
    const k = range.from
    if (inputType === 'deleteContentBackward' || inputType === 'deleteContentForward') {
      const backward = inputType === 'deleteContentBackward'
      const candidates = formatted.positions.filter((position) =>
        backward ? position.end <= selectionStart : position.start >= selectionStart,
      )
      const nearest = backward ? candidates[candidates.length - 1] : candidates[0]
      if (!nearest) {
        return unchanged()
      }
      if (nearest.type === 'sign') {
        signRemoved = true
        from = k
        to = k
      } else {
        const index = formatted.sequence.indexOf(nearest)
        if (nearest.type === 'mark' && sequence.fraction.length > 0) {
          const offset = backward ? nearest.start : nearest.end
          return unchanged(offset, offset)
        }
        from = index
        to = index + 1
        caret = index
      }
    } else if (inputType === 'deleteWordBackward') {
      if (sequence.mark && k === n + 1) {
        from = 0
        to = n
        caret = 0
      } else if (sequence.mark && k > n + 1) {
        from = n + 1
        to = k
        caret = n + 1
      } else {
        from = 0
        to = Math.min(k, n)
        caret = 0
      }
    } else if (inputType === 'deleteWordForward') {
      if (sequence.mark && k === n) {
        from = n + 1
        to = total
      } else if (k < n) {
        from = k
        to = n
      } else {
        from = Math.max(k, n + 1)
        to = total
      }
      caret = k
    } else if (inputType === 'deleteSoftLineBackward' || inputType === 'deleteHardLineBackward') {
      from = 0
      to = k
      caret = 0
      signRemoved = formatted.sign !== null && formatted.sign.end <= selectionStart
    } else if (inputType === 'deleteSoftLineForward' || inputType === 'deleteHardLineForward') {
      from = k
      to = total
      caret = k
      signRemoved = formatted.sign !== null && formatted.sign.start >= selectionStart
    } else {
      return unchanged()
    }
  } else if (from === to && !signRemoved) {
    return unchanged(selectionStart, selectionStart)
  }
  if (from === to && !signRemoved) {
    return unchanged()
  }
  if (signRemoved) {
    sequence = { ...sequence, negative: false }
  }
  sequence = removeRange(sequence, from, to)
  const trimmed = trimSequence(sequence, caret)
  if (emptyIfNoDigits(trimmed.sequence) === null) {
    return finish(EMPTY_CURRENCY_INPUT_STATE, 0, options)
  }
  return finish(fromSequence(trimmed.sequence), trimmed.caret, options)
}

function composeFixed(
  digits: string[],
  negative: boolean,
  config: CurrencyInputConfig,
  keepZero: boolean,
  caret: number,
): { state: CurrencyInputState; caret: number } {
  const max = config.maximumFractionDigits
  let zeros = 0
  while (zeros < digits.length && digits[zeros] === '0') {
    zeros += 1
  }
  const rest = digits.slice(zeros)
  const shift = Math.min(zeros, caret)
  if (rest.length === 0) {
    if (!keepZero) {
      return {
        state: negative ? { negative, integer: '', fraction: null } : EMPTY_CURRENCY_INPUT_STATE,
        caret: 0,
      }
    }
    return { state: { negative, integer: '', fraction: '0'.repeat(max) }, caret: max }
  }
  if (rest.length <= max) {
    const pad = max - rest.length
    return {
      state: { negative, integer: '', fraction: '0'.repeat(pad) + rest.join('') },
      caret: caret - shift + pad,
    }
  }
  return {
    state: {
      negative,
      integer: rest.slice(0, rest.length - max).join(''),
      fraction: rest.slice(rest.length - max).join(''),
    },
    caret: caret - shift,
  }
}

function fixedDigits(state: CurrencyInputState) {
  return [...Array.from(state.integer), ...Array.from(state.fraction ?? '')]
}

function fixedCaretAt(formatted: CurrencyInputText, count: number) {
  const digits = formatted.sequence.filter((position) => position.type === 'digit')
  if (count <= 0) {
    return caretAt(formatted, 0)
  }
  return digits[Math.min(count, digits.length) - 1]?.end ?? formatted.text.length
}

function fixedCount(formatted: CurrencyInputText, offset: number) {
  return formatted.sequence.filter(
    (position) => position.type === 'digit' && position.end <= offset,
  ).length
}

function fixedFinish(state: CurrencyInputState, caret: number, options: CurrencyInputEditOptions) {
  const formatted = formatCurrencyInputText(state, options.config, {
    focused: true,
    plain: options.plain,
  })
  const offset = hasDigits(state) ? fixedCaretAt(formatted, caret) : formatted.text.length
  return {
    state,
    text: formatted.text,
    selectionStart: offset,
    selectionEnd: offset,
    rejected: false,
    attempted: formatted.text,
  }
}

function fixedInsert(
  state: CurrencyInputState,
  formatted: CurrencyInputText,
  range: { from: number; to: number; signInside: boolean },
  data: string,
  options: CurrencyInputEditOptions,
  rejected: () => CurrencyInputEdit,
  unchanged: (start?: number, end?: number) => CurrencyInputEdit,
): CurrencyInputEdit {
  const { config } = options
  const start = options.selectionStart
  const end = options.selectionEnd
  let digits = fixedDigits(state)
  let negative = state.negative && !range.signInside
  let caret = fixedCount(formatted, start)
  const last = fixedCount(formatted, end)
  let changed = false
  if (start !== end && (last > caret || range.signInside)) {
    digits.splice(caret, last - caret)
    changed = true
  }
  let inserted = false
  for (const char of Array.from(data)) {
    const digit = getDigit(char, config)
    if (digit !== null) {
      const integerLength = Math.max(0, digits.length + 1 - config.maximumFractionDigits)
      if (integerLength > CURRENCY_INPUT_INTEGER_LIMIT) {
        return rejected()
      }
      digits = [...digits.slice(0, caret), digit, ...digits.slice(caret)]
      caret += 1
      changed = true
      inserted = true
      continue
    }
    if (getDecimalKey(char, config)) {
      continue
    }
    const step = signOrOther({ negative, integer: [], mark: false, fraction: [] }, 0, char, options)
    if (step.kind === 'rejected') {
      return rejected()
    }
    if (step.kind === 'state') {
      negative = step.sequence.negative
      changed = true
    }
  }
  if (!changed) {
    return unchanged()
  }
  const composed = composeFixed(digits, negative, config, inserted || digits.length > 0, caret)
  return fixedFinish(composed.state, composed.caret, options)
}

function fixedDelete(
  state: CurrencyInputState,
  formatted: CurrencyInputText,
  range: { from: number; to: number; signInside: boolean },
  options: CurrencyInputEditOptions,
  unchanged: (start?: number, end?: number) => CurrencyInputEdit,
): CurrencyInputEdit {
  const { config, inputType } = options
  const start = options.selectionStart
  const end = options.selectionEnd
  const digits = fixedDigits(state)
  let negative = state.negative
  let from = fixedCount(formatted, start)
  let to = fixedCount(formatted, end)
  if (start === end) {
    const backward = inputType.includes('Backward')
    const line = inputType.includes('Line') || inputType.includes('Word')
    const candidates = formatted.positions.filter(
      (position) =>
        position.type !== 'mark' && (backward ? position.end <= start : position.start >= start),
    )
    const nearest = backward ? candidates[candidates.length - 1] : candidates[0]
    if (!nearest) {
      return unchanged()
    }
    if (line) {
      if (backward) {
        from = 0
      } else {
        to = digits.length
      }
      if (
        formatted.sign &&
        (backward ? formatted.sign.end <= start : formatted.sign.start >= start)
      ) {
        negative = false
      }
    } else if (nearest.type === 'sign') {
      negative = false
    } else if (backward) {
      from -= 1
    } else {
      to += 1
    }
  } else if (range.signInside) {
    negative = false
  }
  if (from === to && negative === state.negative) {
    return start === end ? unchanged() : unchanged(start, start)
  }
  const rest = [...digits.slice(0, from), ...digits.slice(to)]
  if (rest.every((digit) => digit === '0') && from !== to) {
    return fixedFinish(EMPTY_CURRENCY_INPUT_STATE, 0, options)
  }
  const composed = composeFixed(rest, negative, config, true, from)
  return fixedFinish(composed.state, composed.caret, options)
}

export interface CurrencyInputFallbackOptions {
  previousText: string
  text: string
  typed: boolean
  state: CurrencyInputState
  config: CurrencyInputConfig
  fixedDecimalEntry?: boolean | undefined
  plain?: boolean | undefined
}

export interface CurrencyInputFallback {
  state: CurrencyInputState
  text: string
  caret: number
  rejected: boolean
}

export function getCurrencyInputFallback(
  options: CurrencyInputFallbackOptions,
): CurrencyInputFallback {
  const { previousText, text, config } = options
  const fixed = Boolean(options.fixedDecimalEntry) && config.maximumFractionDigits > 0
  const textOptions = { focused: true, plain: options.plain }
  const reject = (): CurrencyInputFallback => ({
    state: options.state,
    text: previousText,
    caret: previousText.length,
    rejected: true,
  })
  if (text.trim() === '') {
    return { state: EMPTY_CURRENCY_INPUT_STATE, text: '', caret: 0, rejected: false }
  }
  if (!options.typed) {
    const value = parseCurrencyInputText(text, config)
    if (value === null) {
      return reject()
    }
    const state = getCurrencyInputState(value, config, { fixedDecimalEntry: fixed })
    const formatted = formatCurrencyInputText(state, config, textOptions)
    return { state, text: formatted.text, caret: formatted.text.length, rejected: false }
  }
  const read = readCurrencyInputText(text, config)
  if (!read.state || read.rejected) {
    return reject()
  }
  const state = fixed ? padFixed(read.state, config) : read.state
  const formatted = formatCurrencyInputText(state, config, textOptions)
  let prefix = 0
  while (
    prefix < previousText.length &&
    prefix < text.length &&
    previousText[prefix] === text[prefix]
  ) {
    prefix += 1
  }
  let suffix = 0
  while (
    suffix < previousText.length - prefix &&
    suffix < text.length - prefix &&
    previousText[previousText.length - 1 - suffix] === text[text.length - 1 - suffix]
  ) {
    suffix += 1
  }
  const editEnd = text.length - suffix
  const before = readCurrencyInputText(text.slice(0, editEnd), config).state
  const count = before
    ? before.integer.length + (before.fraction === null ? 0 : before.fraction.length + 1)
    : 0
  return {
    state,
    text: formatted.text,
    caret: caretAt(formatted, count),
    rejected: false,
  }
}

export function fitCurrencyInputValue(value: unknown, config: CurrencyInputConfig): string | null {
  let canonical: string | null = null
  if (typeof value === 'string') {
    canonical = canonicalizeDecimal(value)
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    canonical = canonicalizeDecimal(String(value))
  }
  if (canonical === null) {
    return null
  }
  if (fractionLength(canonical) > config.maximumFractionDigits) {
    return roundDecimal(canonical, config.maximumFractionDigits, config.roundingMode)
  }
  return canonical
}

export function getCurrencyInputValueIssue(name: string, value: unknown): string | null {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'string' && canonicalizeDecimal(value) !== null) {
    return null
  }
  return getCurrencyInputValueWarning(name, value)
}

export function readCurrencyInputBound(value: unknown): string | null {
  if (typeof value === 'string') {
    return canonicalizeDecimal(value)
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return canonicalizeDecimal(String(value))
  }
  return null
}

export function getCurrencyInputBoundIssue(name: string, value: unknown): string | null {
  if (value === undefined || value === null) {
    return null
  }
  return readCurrencyInputBound(value) === null ? getCurrencyInputBoundWarning(name, value) : null
}

export function areCurrencyInputNegativesAllowed(min: string | null) {
  return min === null || compareDecimal(min, '0') < 0
}

export function formatCurrencyInput(
  value: string | null,
  options: CurrencyInputFormatOptions,
): string {
  const config = getCurrencyInputConfig(options)
  const fitted = fitCurrencyInputValue(value, config)
  return formatCurrencyInputText(getCurrencyInputState(fitted, config), config).text
}

export function parseCurrencyInput(text: string, options: CurrencyInputFormatOptions) {
  return parseCurrencyInputText(text, getCurrencyInputConfig(options))
}

export type CurrencyInputMode = 'numeric' | 'decimal' | 'text'

export function getCurrencyInputMode(options: {
  ios: boolean
  android: boolean
  connected: boolean
  negativesAllowed: boolean
  maximumFractionDigits: number
}): CurrencyInputMode {
  const precise = options.maximumFractionDigits > 0
  if (options.connected && options.negativesAllowed) {
    if (options.ios) {
      return 'text'
    }
    if (options.android) {
      return 'numeric'
    }
  }
  return precise ? 'decimal' : 'numeric'
}

export function isCurrencyInputType(type: unknown): type is 'text' {
  return type === 'text'
}

export interface CurrencyInputInputPropsOptions {
  type?: string | undefined
  inputMode?: string | undefined
  autoComplete?: string | undefined
  autoCorrect?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
  derivedInputMode: string
  required: boolean
}

export function getCurrencyInputInputProps(options: CurrencyInputInputPropsOptions): Props {
  return {
    type: 'text',
    inputMode: options.inputMode ?? options.derivedInputMode,
    autoComplete: options.autoComplete ?? 'off',
    autoCorrect: options.autoCorrect ?? 'off',
    spellCheck: options.spellCheck ?? false,
    'aria-required': options.required ? true : undefined,
  }
}

export interface CurrencyInputHiddenInputPropsOptions {
  inputId: string | undefined
  name: string | undefined
  form: string | undefined
  value: string
  min: string | undefined
  max: string | undefined
  required: boolean
  disabled: boolean
  readOnly: boolean
}

export function getCurrencyInputHiddenInputProps(
  options: CurrencyInputHiddenInputPropsOptions,
): Props {
  const { inputId, name } = options
  return {
    type: 'number',
    tabIndex: -1,
    'aria-hidden': true,
    id: inputId && name == null ? `${inputId}-hidden-input` : undefined,
    name,
    form: options.form,
    value: options.value,
    min: options.min,
    max: options.max,
    step: 'any',
    required: options.required,
    disabled: options.disabled,
    readOnly: options.readOnly,
    style: getHiddenInputStyle(name),
    onInvalid: handleHiddenInputInvalid,
  }
}

export function getCurrencyInputSymbolProps(): Props {
  return { 'aria-hidden': true }
}

const hidden = () => null

export const currencyInputStateAttributes: StateAttributesMapping<CurrencyInputRootState> = {
  value: hidden,
  formattedValue: hidden,
  currency: hidden,
  ...fieldValidityMapping,
}

export const currencyInputSymbolStateAttributes: StateAttributesMapping<CurrencyInputSymbolState> =
  {
    value: hidden,
    formattedValue: hidden,
    currency: hidden,
    symbol: hidden,
    filled: hidden,
    readOnly: hidden,
    required: hidden,
    touched: hidden,
    dirty: hidden,
    valid: hidden,
  }
