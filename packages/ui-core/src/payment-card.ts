import { toAsciiDigits } from './dateField'
import {
  MASKED_INPUT_INSERT_TYPES,
  formatMaskedInputValue,
  getMaskedInputEdit,
  mapMaskedInputCaret,
  parseMaskedInputMask,
} from './masked-input'
import type { MaskedInputPart } from './masked-input'

/**
 * The pure decisions of PaymentCard: the brand table and detection, the check digit, the expiry,
 * the edit of each input and what is wrong with its value. Nothing here reads the DOM or the
 * clock.
 */

/** Digits a card number starts with, or an inclusive range of them (both ends of equal length). */
export type PaymentCardPrefix = string | readonly [from: string, to: string]

export interface PaymentCardBrandInfo {
  readonly id: string
  /** The brand's name, which `PaymentCard.Brand` shows. */
  readonly label: string
  readonly prefixes: readonly PaymentCardPrefix[]
  /** Every valid length of the number. */
  readonly lengths: readonly number[]
  /** The positions of the digits a space comes before. */
  readonly gaps: readonly number[]
  /** The length of the security code. */
  readonly codeLength: number
  /** Whether the number ends with a check digit. `true` when left out. */
  readonly luhn?: boolean | undefined
}

export type PaymentCardError =
  | 'incomplete'
  | 'invalid-number'
  | 'unsupported-brand'
  | 'invalid-month'
  | 'expired'
  | 'too-far'

export interface PaymentCardLabels {
  /** The brands' names by id, over the `label` of each. */
  brands: Readonly<Record<string, string>>
  invalidNumber: string
  unsupportedBrand: string
  invalidMonth: string
  expired: string
  tooFar: string
}

export const DEFAULT_PAYMENT_CARD_LABELS: PaymentCardLabels = {
  brands: {},
  invalidNumber: 'Check the card number.',
  unsupportedBrand: 'This type of card is not accepted.',
  invalidMonth: 'Enter a month from 01 to 12.',
  expired: 'This card has expired.',
  tooFar: 'Check the expiry year.',
}

export const PAYMENT_CARD_DEFAULTS = {
  autoAdvance: false,
  maxYears: 19,
  expiryPlaceholder: 'MM/YY',
}

const FOURS = [4, 8, 12, 16]

export const PAYMENT_CARD_BRANDS: readonly PaymentCardBrandInfo[] = [
  {
    id: 'visa',
    label: 'Visa',
    prefixes: ['4'],
    lengths: [16, 18, 19],
    gaps: FOURS,
    codeLength: 3,
  },
  {
    id: 'mastercard',
    label: 'Mastercard',
    prefixes: [
      ['51', '55'],
      ['2221', '2720'],
    ],
    lengths: [16],
    gaps: FOURS,
    codeLength: 3,
  },
  {
    id: 'american-express',
    label: 'American Express',
    prefixes: ['34', '37'],
    lengths: [15],
    gaps: [4, 10],
    codeLength: 4,
  },
  {
    id: 'diners-club',
    label: 'Diners Club',
    prefixes: [['300', '305'], '36', '38', '39'],
    lengths: [14, 16, 19],
    gaps: [4, 10],
    codeLength: 3,
  },
  {
    id: 'discover',
    label: 'Discover',
    prefixes: ['6011', ['644', '649'], '65'],
    lengths: [16, 19],
    gaps: FOURS,
    codeLength: 3,
  },
  {
    id: 'jcb',
    label: 'JCB',
    prefixes: ['2131', '1800', ['3528', '3589']],
    lengths: [16, 17, 18, 19],
    gaps: FOURS,
    codeLength: 3,
  },
  {
    id: 'unionpay',
    label: 'UnionPay',
    prefixes: [
      '620',
      ['62100', '62182'],
      ['62184', '62197'],
      ['622', '626'],
      '6270',
      '6272',
      '6276',
      ['627700', '627779'],
      ['627781', '627799'],
      ['6282', '6289'],
      ['6291', '6292'],
      '810',
      ['8110', '8171'],
    ],
    lengths: [14, 15, 16, 17, 18, 19],
    gaps: FOURS,
    codeLength: 3,
    luhn: false,
  },
  {
    id: 'maestro',
    label: 'Maestro',
    prefixes: [['500000', '504174'], ['504176', '506698'], ['506779', '508999'], ['56', '59'], '6'],
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    gaps: FOURS,
    codeLength: 3,
  },
  {
    id: 'troy',
    label: 'Troy',
    prefixes: [
      '9792',
      '650052',
      ['650082', '650083'],
      '650092',
      '650161',
      '650170',
      '650173',
      '650175',
      '650268',
      '650271',
      ['650273', '650274'],
      ['650456', '650457'],
      '650836',
      ['650846', '650850'],
      '650923',
      '650987',
      '650990',
      '654997',
      '657366',
      '657998',
      '658758',
      ['658767', '658768'],
      ['65083700', '65083704'],
      ['65085800', '65085804'],
      ['65085900', '65085901'],
      '65086000',
      ['65086100', '65086105'],
      ['65086200', '65086203'],
      ['65875000', '65875003'],
      '65875009',
      ['65875101', '65875104'],
      '65875200',
      '65875501',
      '65875601',
      '65875900',
      ['65876000', '65876002'],
      ['65876100', '65876103'],
      '65876110',
      ['65876115', '65876116'],
      ['65876200', '65876201'],
      '65876500',
      ['65876504', '65876505'],
      ['65876600', '65876602'],
      ['65877100', '65877101'],
      ['65877600', '65877602'],
      '65877700',
      ['65877801', '65877802'],
      ['65878200', '65878202'],
      ['65878300', '65878311'],
      ['65878400', '65878405'],
      ['65878500', '65878505'],
      ['65878600', '65878601'],
      '65879800',
      '65880800',
      '65880900',
    ],
    lengths: [16],
    gaps: FOURS,
    codeLength: 3,
  },
]

/** The lengths a number of no known brand may have: ISO/IEC 7812-1's longest, Maestro's shortest. */
const UNKNOWN_LENGTHS = [12, 13, 14, 15, 16, 17, 18, 19]
const MAX_NUMBER_LENGTH = 19
const UNKNOWN_CODE_LENGTHS = [3, 4]

/** The length of the longest prefix of `brand` the digits have, `0` while they only may, `-1` for none. */
function matchPrefix(brand: PaymentCardBrandInfo, digits: string) {
  let match = -1
  for (const prefix of brand.prefixes) {
    const [from, to] = typeof prefix === 'string' ? [prefix, prefix] : prefix
    const length = Math.min(digits.length, from.length)
    const typed = digits.slice(0, length)
    if (typed < from.slice(0, length) || typed > to.slice(0, length)) continue
    match = Math.max(match, digits.length >= from.length ? from.length : 0)
  }
  return match
}

export interface PaymentCardDetection {
  /** The brand, once it is certain. */
  brand: PaymentCardBrandInfo | undefined
  /** Every brand the digits can still become. */
  candidates: readonly PaymentCardBrandInfo[]
}

/**
 * The brand of a number. It is certain when one candidate is left, or when the digits hold the
 * whole prefix of every candidate: the longest prefix then wins (`6011` over `6`).
 */
export function detectPaymentCardBrand(
  digits: string,
  brands: readonly PaymentCardBrandInfo[] = PAYMENT_CARD_BRANDS,
): PaymentCardDetection {
  if (digits === '') return { brand: undefined, candidates: brands }
  const matches = brands
    .map((brand) => ({ brand, match: matchPrefix(brand, digits) }))
    .filter(({ match }) => match >= 0)
  const candidates = matches.map(({ brand }) => brand)
  if (matches.length > 1 && matches.some(({ match }) => match === 0)) {
    return { brand: undefined, candidates }
  }
  const longest = Math.max(...matches.map(({ match }) => match))
  return { brand: matches.find(({ match }) => match === longest)?.brand, candidates }
}

/** The name of a brand by its id, `''` for none. */
export function getPaymentCardBrandLabel(
  id: string | null,
  brands: readonly PaymentCardBrandInfo[] = PAYMENT_CARD_BRANDS,
  labels?: Partial<PaymentCardLabels> | undefined,
) {
  if (id === null) return ''
  return labels?.brands?.[id] ?? brands.find((brand) => brand.id === id)?.label ?? ''
}

/** Whether the digits end with the check digit of ISO/IEC 7812-1. */
export function isLuhnValid(digits: string) {
  let sum = 0
  for (let index = 0; index < digits.length; index += 1) {
    const digit = Number(digits[digits.length - 1 - index])
    const doubled = index % 2 === 1 ? digit * 2 : digit
    sum += doubled > 9 ? doubled - 9 : doubled
  }
  return digits !== '' && sum % 10 === 0
}

/** The digits of a text, in ASCII. */
const digitsOf = (text: string) => toAsciiDigits(text).replace(/\D/g, '')

/**
 * What `value` is worth as a card number or a security code: every digit of it. One that is too long
 * is invalid; cut short, it could be another card's.
 */
export const fitPaymentCardDigits = digitsOf

/** What `value` is worth as an expiry: `MMYY` when it reads as one, else every digit of it. */
export const fitPaymentCardExpiry = (value: string) =>
  parsePaymentCardExpiry(value) ?? digitsOf(value)

const isMonth = (month: string) => month >= '01' && month <= '12' && month.length === 2

/**
 * A whole expiry as `MMYY`: `MM/YY`, `M/YY`, `MM/YYYY`, `YYYY-MM` with any separator, `MMYY`,
 * `MMYYYY` or `YYYYMM`. `null` for anything else, a month past 12 or a year of another century.
 */
export function parsePaymentCardExpiry(text: string): string | null {
  const groups = toAsciiDigits(text).match(/\d+/g) ?? []
  let month: string
  let year: string
  if (groups.length === 2) {
    ;[month, year] = groups[0].length === 4 ? [groups[1], groups[0]] : groups
  } else if (groups.length === 1 && groups[0].length === 4) {
    ;[month, year] = [groups[0].slice(0, 2), groups[0].slice(2)]
  } else if (groups.length === 1 && groups[0].length === 6) {
    const [first, last] = [groups[0].slice(0, 2), groups[0].slice(2)]
    ;[month, year] = isMonth(first) ? [first, last] : [last.slice(2), first + last.slice(0, 2)]
  } else {
    return null
  }
  month = month.padStart(2, '0')
  if (!isMonth(month) || !/^(?:20)?\d\d$/.test(year)) return null
  return month + year.slice(-2)
}

export interface PaymentCardNumberModel {
  text: string
  /** The brand's id, `null` while it is not certain. */
  brand: string | null
  complete: boolean
  error: PaymentCardError | null
  /** Whether no digit can follow. */
  full: boolean
  pattern: string | undefined
}

export interface PaymentCardNumberConfig {
  brands?: readonly PaymentCardBrandInfo[] | undefined
  acceptedBrands?: readonly string[] | undefined
}

const lengthPattern = (lengths: readonly number[]) =>
  lengths.map((length) => `\\d{${length}}`).join('|')

const numberLayout = (digits: string, brands: readonly PaymentCardBrandInfo[] | undefined) => {
  const { brand, candidates } = detectPaymentCardBrand(digits, brands)
  return {
    brand,
    candidates,
    lengths: brand?.lengths ?? UNKNOWN_LENGTHS,
    gaps: brand?.gaps ?? FOURS,
  }
}

export function getPaymentCardNumberModel(
  digits: string,
  { brands, acceptedBrands }: PaymentCardNumberConfig = {},
): PaymentCardNumberModel {
  const { brand, candidates, lengths, gaps } = numberLayout(digits, brands)
  const complete = lengths.includes(digits.length) && (brand?.luhn === false || isLuhnValid(digits))
  const supported =
    !acceptedBrands ||
    (brand ? [brand] : candidates).some((candidate) => acceptedBrands.includes(candidate.id))
  let error: PaymentCardError | null = null
  if (digits !== '') {
    if (!supported) error = 'unsupported-brand'
    else if (!lengths.includes(digits.length)) error = 'incomplete'
    else if (!complete) error = 'invalid-number'
  }
  return {
    text: formatDigits(digits, gaps),
    brand: brand?.id ?? null,
    complete,
    error,
    full: digits.length >= Math.max(...lengths),
    // A card that is not accepted is reported as that, however short its number is.
    pattern: error === 'unsupported-brand' ? undefined : lengthPattern(lengths),
  }
}

export interface PaymentCardCodeModel {
  text: string
  complete: boolean
  error: PaymentCardError | null
  full: boolean
  pattern: string
}

const codeLengths = (brand: PaymentCardBrandInfo | undefined) =>
  brand ? [brand.codeLength] : UNKNOWN_CODE_LENGTHS

export function getPaymentCardCodeModel(
  digits: string,
  brand: PaymentCardBrandInfo | undefined,
): PaymentCardCodeModel {
  const lengths = codeLengths(brand)
  const complete = lengths.includes(digits.length)
  return {
    text: digits,
    complete,
    error: digits === '' || complete ? null : 'incomplete',
    full: digits.length >= Math.max(...lengths),
    pattern: lengthPattern(lengths),
  }
}

export interface PaymentCardExpiryModel {
  text: string
  /** `null` until both digits of a real month are there. */
  month: number | null
  /** Four digits, `null` until both of the box's are there. */
  year: number | null
  complete: boolean
  full: boolean
  pattern: string
}

export function getPaymentCardExpiryModel(value: string): PaymentCardExpiryModel {
  const month = value.slice(0, 2)
  const complete = value.length === 4
  return {
    text: formatMaskedInputValue(value, expiryParts(value)).text,
    month: isMonth(month) ? Number(month) : null,
    year: complete ? 2000 + Number(value.slice(2)) : null,
    complete,
    full: complete,
    pattern: '\\d{4}',
  }
}

/** What is wrong with an expiry in the month `now`; a card is good through its last month. */
export function getPaymentCardExpiryError(
  value: string,
  now: { year: number; month: number },
  maxYears: number = PAYMENT_CARD_DEFAULTS.maxYears,
): PaymentCardError | null {
  if (value === '') return null
  const { month, year } = getPaymentCardExpiryModel(value)
  if (value.length >= 2 && month === null) return 'invalid-month'
  if (month === null || year === null) return 'incomplete'
  if (year < now.year || (year === now.year && month < now.month)) return 'expired'
  return year > now.year + maxYears ? 'too-far' : null
}

const MESSAGES: Partial<Record<PaymentCardError, Exclude<keyof PaymentCardLabels, 'brands'>>> = {
  'invalid-number': 'invalidNumber',
  'unsupported-brand': 'unsupportedBrand',
  'invalid-month': 'invalidMonth',
  expired: 'expired',
  'too-far': 'tooFar',
}

/**
 * The message of an error, `''` for none and for `incomplete`, which the pattern reports. An empty
 * label gives the default one: the browser reads an empty message as a valid value.
 */
export function getPaymentCardErrorMessage(
  error: PaymentCardError | null,
  labels?: Partial<PaymentCardLabels> | undefined,
) {
  const key = error && MESSAGES[error]
  return key ? labels?.[key] || DEFAULT_PAYMENT_CARD_LABELS[key] : ''
}

const layouts = new Map<string, readonly MaskedInputPart[]>()
function partsOf(mask: string) {
  let parts = layouts.get(mask)
  if (!parts) layouts.set(mask, (parts = parseMaskedInputMask(mask).parts))
  return parts
}
const digitParts = (gaps: readonly number[], length: number) =>
  partsOf(Array.from({ length }, (_, index) => (gaps.includes(index) ? ' 9' : '9')).join(''))
const expiryParts = (value: string) => partsOf('99/99'.padEnd(value.length + 1, '9'))

const formatDigits = (digits: string, gaps: readonly number[]) =>
  formatMaskedInputValue(digits, digitParts(gaps, digits.length)).text

export interface PaymentCardEditOptions {
  value: string
  /** The formatted `value`, which the selection is in. */
  text: string
  selectionStart: number
  selectionEnd: number
  inputType: string
  data: string | null
}

export interface PaymentCardEdit {
  value: string
  text: string
  selectionStart: number
  selectionEnd: number
  /** Whether a character was refused. */
  rejected: boolean
  /** The text with the data put in at the selection. */
  attempted: string
}

const unchangedEdit = (options: PaymentCardEditOptions, rejected: boolean): PaymentCardEdit => {
  const { value, text, selectionStart, selectionEnd, data } = options
  return {
    value,
    text,
    selectionStart,
    selectionEnd,
    rejected,
    attempted: text.slice(0, selectionStart) + (data ?? '') + text.slice(selectionEnd),
  }
}

const withoutSeparators = (text: string) => text.replace(/[\s\p{Pd}\p{Cf}\u2212]/gu, '')

interface DigitsLayout {
  gaps: readonly number[]
  /** The most digits that can be typed. */
  limit: number
}

/**
 * An edit of a run of digits whose grouping and longest length follow the digits: the edit is made
 * in the grouping of the value it starts from, and the caret then stays by its digit in the new
 * one. An insertion past the limit is refused whole, and no digit already there is dropped for a
 * shorter limit.
 */
function editDigits(
  options: PaymentCardEditOptions,
  layoutOf: (digits: string) => DigitsLayout,
): PaymentCardEdit {
  const { value, inputType } = options
  const { gaps } = layoutOf(value)
  // One slot more than fits, so that a text too long shows as that.
  const parts = digitParts(gaps, Math.max(MAX_NUMBER_LENGTH, value.length) + 1)
  const edit = getMaskedInputEdit({ ...options, parts, normalizeValue: withoutSeparators })
  if (!edit) return unchangedEdit(options, false)
  if (edit.value === value) return edit
  const next = edit.value
  const caret = mapMaskedInputCaret(edit.selectionStart, next, parts, true)
  const inserted = MASKED_INPUT_INSERT_TYPES.has(inputType)
  const layout = layoutOf(next)
  if (inserted && next.length > layout.limit && next.length > value.length) {
    return unchangedEdit(options, true)
  }
  const nextParts = digitParts(layout.gaps, next.length)
  const { text, slotOffsets } = formatMaskedInputValue(next, nextParts)
  const offset =
    inserted && caret > 0
      ? slotOffsets[caret - 1] + 1
      : mapMaskedInputCaret(caret, next, nextParts, false)
  return {
    value: next,
    text,
    selectionStart: offset,
    selectionEnd: offset,
    rejected: edit.rejected,
    attempted: edit.attempted,
  }
}

export const editPaymentCardNumber = (
  options: PaymentCardEditOptions,
  brands?: readonly PaymentCardBrandInfo[] | undefined,
) =>
  editDigits(options, (digits) => {
    const { gaps, lengths } = numberLayout(digits, brands)
    return { gaps, limit: Math.max(...lengths) }
  })

export const editPaymentCardCode = (
  options: PaymentCardEditOptions,
  brand: PaymentCardBrandInfo | undefined,
) => {
  const limit = Math.max(...codeLengths(brand))
  return editDigits(options, () => ({ gaps: [], limit }))
}

const SEPARATOR = /^[\s/.\p{Pd}\u2212]$/u

/** One typed character in an expiry: the month pads and refuses, a separator ends a one-digit month. */
function typeExpiry(options: PaymentCardEditOptions, char: string): PaymentCardEdit {
  const { value, text, selectionStart, selectionEnd } = options
  const parts = expiryParts(value)
  if (SEPARATOR.test(char)) {
    if (value.length !== 1 || value === '0' || selectionEnd !== text.length) {
      return unchangedEdit(options, false)
    }
    return { ...unchangedEdit(options, false), ...expiryEnd(`0${value}`) }
  }
  const slot = mapMaskedInputCaret(Math.min(selectionStart, selectionEnd), value, parts, true)
  const data = slot === 0 && /^[2-9]$/.test(char) ? `0${char}` : char
  const edit = getMaskedInputEdit({ ...options, inputType: 'insertText', data, parts })!
  // Only the second digit is judged: the first may push the year of a month being replaced.
  if (slot === 1 && !isMonth(edit.value.slice(0, 2))) return unchangedEdit(options, true)
  return edit
}

const expiryEnd = (value: string) => {
  const { text } = formatMaskedInputValue(value, expiryParts(value))
  return { value, text, selectionStart: text.length, selectionEnd: text.length }
}

export function editPaymentCardExpiry(options: PaymentCardEditOptions): PaymentCardEdit {
  if (!MASKED_INPUT_INSERT_TYPES.has(options.inputType)) {
    const parts = expiryParts(options.value)
    return getMaskedInputEdit({ ...options, parts }) ?? unchangedEdit(options, false)
  }
  const data = toAsciiDigits(options.data ?? '')
  const chars = Array.from(data)
  if (chars.length > 1) {
    const parsed = parsePaymentCardExpiry(data)
    if (parsed !== null) return { ...unchangedEdit(options, false), ...expiryEnd(parsed) }
  }
  let edit = unchangedEdit(options, false)
  for (const char of chars) {
    edit = typeExpiry({ ...options, ...edit }, char)
    if (edit.rejected) return unchangedEdit(options, true)
  }
  return { ...edit, attempted: unchangedEdit(options, false).attempted }
}

export interface PaymentCardInputOptions {
  previousText: string
  text: string
  /** The caret the browser left in `text`. */
  caret: number
  inputType: string
  /** Whether `text` is `previousText` with one edit; any other (autofill) replaces it whole. */
  typed: boolean
}

/**
 * The edit behind an `input` event with no `beforeinput`. The text after the caret is the one the
 * browser did not touch, which tells equal digits apart.
 */
export function getPaymentCardInputEdit(
  options: PaymentCardInputOptions,
): Omit<PaymentCardEditOptions, 'value' | 'text'> {
  const { previousText, text, caret, inputType, typed } = options
  let start = 0
  let end = previousText.length
  let dataEnd = text.length
  if (typed) {
    if (previousText.endsWith(text.slice(caret))) {
      end -= text.length - caret
      dataEnd = caret
    }
    while (start < end && start < dataEnd && previousText[start] === text[start]) start += 1
  }
  const data = text.slice(start, dataEnd)
  if (data !== '') {
    const type = typed ? 'insertText' : 'insertFromPaste'
    return { selectionStart: start, selectionEnd: end, inputType: type, data }
  }
  // A deleted separator takes the digit beside it, as Backspace and Delete do.
  const separator = end - start === 1 && /\D/.test(previousText[start])
  return {
    selectionStart: separator ? end : start,
    selectionEnd: end,
    inputType: inputType.endsWith('Forward') ? 'deleteContentForward' : 'deleteContentBackward',
    data: null,
  }
}

export const PAYMENT_CARD_CONTROLLED_WARNING =
  'PaymentCard: an input was given a `value` without `onValueChange`, so every edit is undone. ' +
  'Pass `onValueChange` to update the value, `defaultValue` for an uncontrolled input, or ' +
  '`readOnly` on `PaymentCard.Root`.'
