import { toAsciiDigits } from './dateField'
import { REASONS, createChangeEventDetails, createGenericEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { fieldValidityMapping } from './field'
import type { FieldRootState } from './field'
import { formatMaskedInputValue, parseMaskedInputMask } from './masked-input'
import type { MaskedInputParsedMask } from './masked-input'
import type { StateAttributesMapping } from './props'

/** One way a region writes its numbers, as `@hamur/phone-data` gives it. */
export interface PhoneInputNumberFormat {
  pattern: string
  format: string
  intlFormat?: string | undefined
  leadingDigits?: readonly string[] | undefined
  nationalPrefixRule?: string | undefined
  nationalPrefixOptional?: boolean | undefined
}

/** A region's numbering plan, as `@hamur/phone-data` gives it. */
export interface PhoneInputRegion {
  callingCode: string
  internationalPrefix?: string | undefined
  nationalPrefix?: string | undefined
  main?: boolean | undefined
  lengths?: readonly number[] | undefined
  nationalPrefixForParsing?: string | undefined
  nationalPrefixTransformRule?: string | undefined
  leadingDigits?: string | undefined
  pattern?: string | undefined
  formats?: readonly PhoneInputNumberFormat[] | undefined
}

/** Regions by their code, and non-geographic calling codes by `+` and the code. */
export type PhoneInputMetadata = Readonly<Record<string, PhoneInputRegion>>

export type PhoneInputFormat = 'international' | 'national'
export type PhoneInputLengthError = 'too-short' | 'too-long' | 'invalid-country-code'

export type PhoneInputChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.itemPress
  | typeof REASONS.formReset
  | typeof REASONS.none
export type PhoneInputCountryChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputPaste
  | typeof REASONS.itemPress
  | typeof REASONS.formReset
  | typeof REASONS.none
export type PhoneInputInvalidEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste

export interface PhoneInputNumberDetails {
  /** The region of the number, or `null`. */
  country: string | null
  /** The calling code, without `+`, or `null` while it is incomplete. */
  callingCode: string | null
  /** The digits of the national significant number. */
  nationalNumber: string
  /** The text the Input shows. */
  formattedValue: string
  /** Whether the number has a possible length for its region. */
  possible: boolean
  lengthError: PhoneInputLengthError | null
}

export interface PhoneInputChangeEventDetails
  extends ChangeEventDetails<PhoneInputChangeEventReason>, PhoneInputNumberDetails {}

export interface PhoneInputCountryChangeEventDetails extends ChangeEventDetails<PhoneInputCountryChangeEventReason> {}

export interface PhoneInputInvalidEventDetails {
  reason: PhoneInputInvalidEventReason
  event: Event
}

export function createPhoneInputChangeDetails(
  reason: PhoneInputChangeEventReason,
  event: Event | undefined,
  number: PhoneInputNumberDetails,
): PhoneInputChangeEventDetails {
  return createChangeEventDetails(reason, event, undefined, {
    ...number,
  }) as PhoneInputChangeEventDetails
}

export function createPhoneInputCountryChangeDetails(
  reason: PhoneInputCountryChangeEventReason,
  event: Event | undefined,
): PhoneInputCountryChangeEventDetails {
  return createChangeEventDetails(reason, event) as PhoneInputCountryChangeEventDetails
}

export function createPhoneInputInvalidDetails(
  reason: PhoneInputInvalidEventReason,
  event: Event | undefined,
) {
  return createGenericEventDetails(reason, event) as PhoneInputInvalidEventDetails
}

export interface PhoneInputRootState extends FieldRootState {
  /** The number in E.164 (`+905321234567`), or `''`. */
  value: string
  country: string | null
  formattedValue: string
  possible: boolean
  empty: boolean
  readOnly: boolean
  required: boolean
}

export const PHONE_INPUT_NO_METADATA_WARNING =
  'PhoneInput: `PhoneInput.Root` has no `metadata`, so it cannot tell a calling code, a ' +
  'possible length or a format, and the number is shown ungrouped. Pass the numbering data, ' +
  'for example from `@hamur/phone-data`.'

export const PHONE_INPUT_NO_INPUT_WARNING =
  'PhoneInput: `PhoneInput.Root` has no `PhoneInput.Input`, so the user cannot edit the number ' +
  'and the form only receives its default. Render a `PhoneInput.Input` inside the Root.'

export const PHONE_INPUT_CONTROLLED_WARNING =
  'PhoneInput: `PhoneInput.Root` was given a `value` without `onValueChange`, so every edit is ' +
  'undone. Pass `onValueChange` to update the value, `defaultValue` for an uncontrolled field, ' +
  'or `readOnly`.'

export const PHONE_INPUT_TRIGGER_LABEL_WARNING =
  'PhoneInput: `PhoneInput.Trigger` has no `aria-label` or `aria-labelledby`, so screen readers ' +
  'announce it by the country alone and the user cannot tell it chooses the country of the ' +
  'number. Pass an `aria-label` such as "Country".'

export function getPhoneInputValueWarning(value: unknown) {
  return (
    `PhoneInput: the \`value\` ${JSON.stringify(value) ?? String(value)} of \`PhoneInput.Root\` ` +
    "is not an E.164 number or `''`, so it is read as the number it holds. Pass `+`, the " +
    'calling code and the digits, such as `"+905321234567"`.'
  )
}

/** The longest national significant number without data (ITU-T E.164 leaves 15 with the code). */
export const PHONE_INPUT_MAX_DIGITS = 17

interface Group {
  main: string | null
  regions: string[]
}

interface Index {
  groups: Map<string, Group>
  nonGeographic: Set<string>
}

const indexes = new WeakMap<object, Index>()

function indexOf(metadata: PhoneInputMetadata): Index {
  let index = indexes.get(metadata)
  if (index) {
    return index
  }
  index = { groups: new Map(), nonGeographic: new Set() }
  for (const id of Object.keys(metadata)) {
    const region = metadata[id]
    if (!region || typeof region.callingCode !== 'string') {
      continue
    }
    let group = index.groups.get(region.callingCode)
    if (!group) {
      group = { main: null, regions: [] }
      index.groups.set(region.callingCode, group)
    }
    if (id.startsWith('+')) {
      index.nonGeographic.add(region.callingCode)
      continue
    }
    group.regions.push(id)
    if (region.main || group.main === null) {
      group.main = region.main || group.regions.length === 1 ? id : group.main
    }
  }
  indexes.set(metadata, index)
  return index
}

const regexes = new Map<string, RegExp | null>()

function regex(source: string, anchoredEnd: boolean) {
  const key = `${anchoredEnd ? '$' : '^'}${source}`
  let compiled = regexes.get(key)
  if (compiled === undefined) {
    try {
      compiled = new RegExp(`^(?:${source})${anchoredEnd ? '$' : ''}`)
    } catch {
      compiled = null
    }
    regexes.set(key, compiled)
  }
  return compiled
}

function digitsOf(text: string) {
  return toAsciiDigits(text).replace(/\D/g, '')
}

/** The calling code the digits after `+` start with: `null` while incomplete, `''` if none. */
export function getPhoneInputCallingCode(
  digits: string,
  metadata: PhoneInputMetadata,
): string | null {
  const { groups } = indexOf(metadata)
  for (let length = 1; length <= 3 && length <= digits.length; length += 1) {
    const code = digits.slice(0, length)
    if (groups.has(code)) {
      return code
    }
  }
  return digits.length >= 3 ? '' : null
}

/** The regions of a calling code, its main region first. */
export function getPhoneInputRegions(callingCode: string, metadata: PhoneInputMetadata) {
  const group = indexOf(metadata).groups.get(callingCode)
  if (!group) {
    return []
  }
  return group.main
    ? [group.main, ...group.regions.filter((region) => region !== group.main)]
    : group.regions
}

/**
 * The region of a national number under a calling code: one its leading digits or its pattern
 * name, else `current` when it has the code, else the code's main region.
 */
export function getPhoneInputRegion(
  callingCode: string,
  nationalNumber: string,
  metadata: PhoneInputMetadata,
  current?: string | null,
): string | null {
  const regions = getPhoneInputRegions(callingCode, metadata)
  if (regions.length === 0) {
    return null
  }
  const [main] = regions
  if (regions.length > 1 && nationalNumber !== '') {
    for (const id of regions) {
      if (id === main) {
        continue
      }
      const region = metadata[id]
      const leading = region.leadingDigits ? regex(region.leadingDigits, false) : null
      if (leading?.test(nationalNumber)) {
        return id
      }
      const pattern = region.pattern ? regex(region.pattern, true) : null
      if (pattern?.test(nationalNumber)) {
        return id
      }
    }
  }
  if (current && regions.includes(current)) {
    return current
  }
  return main
}

function regionOf(country: string | null | undefined, metadata: PhoneInputMetadata) {
  return country && !country.startsWith('+') ? (metadata[country] ?? null) : null
}

function mainOf(callingCode: string, metadata: PhoneInputMetadata) {
  const main = indexOf(metadata).groups.get(callingCode)?.main
  return main ? metadata[main] : undefined
}

function lengthsOf(region: PhoneInputRegion | null | undefined) {
  return region?.lengths && region.lengths.length > 0 ? region.lengths : null
}

/** The longest national number a region takes. */
export function getPhoneInputMaxLength(region: PhoneInputRegion | null | undefined) {
  const lengths = lengthsOf(region)
  return lengths ? Math.max(...lengths) : PHONE_INPUT_MAX_DIGITS
}

/** How a national number's length fails its region's possible lengths, or `null`. */
export function getPhoneInputLengthError(
  nationalNumber: string,
  region: PhoneInputRegion | null | undefined,
): PhoneInputLengthError | null {
  if (!region) {
    return 'invalid-country-code'
  }
  const length = nationalNumber.length
  const lengths = lengthsOf(region)
  if (!lengths) {
    return length < 2 ? 'too-short' : length > PHONE_INPUT_MAX_DIGITS ? 'too-long' : null
  }
  if (lengths.includes(length)) {
    return null
  }
  return length > Math.max(...lengths) ? 'too-long' : 'too-short'
}

function ranges(lengths: readonly number[]) {
  const sorted = [...new Set(lengths)].sort((a, b) => a - b)
  const parts: string[] = []
  for (let index = 0; index < sorted.length; index += 1) {
    const start = sorted[index]
    let end = start
    while (sorted[index + 1] === end + 1) {
      index += 1
      end += 1
    }
    parts.push(start === end ? `\\d{${start}}` : `\\d{${start},${end}}`)
  }
  return parts.length === 1 ? parts[0] : `(?:${parts.join('|')})`
}

/**
 * The hidden input's `pattern`: `+`, the calling code and a possible length of the region's
 * national number; one that nothing matches while the calling code is unknown.
 */
export function getPhoneInputPattern(
  callingCode: string | null,
  region: PhoneInputRegion | null | undefined,
) {
  if (!callingCode || !region) {
    return '(?!)'
  }
  const lengths = lengthsOf(region)
  return `\\+${callingCode}${lengths ? ranges(lengths) : `\\d{2,${PHONE_INPUT_MAX_DIGITS}}`}`
}

const SAMPLES = Array.from({ length: 111 }, (_, index) =>
  index < 1 ? '' : index < 11 ? String(index - 1) : String(index - 11).padStart(2, '0'),
)

/** Whether digits are an international prefix, or may still become one. */
function prefixState(digits: string, source: string | undefined): 'full' | 'partial' | 'no' {
  const pattern = source ? regex(source, true) : null
  if (!pattern || digits === '') {
    return 'no'
  }
  for (let length = 1; length <= digits.length; length += 1) {
    if (pattern.test(digits.slice(0, length)) && length < digits.length) {
      return 'full'
    }
  }
  if (pattern.test(digits)) {
    return 'partial'
  }
  return SAMPLES.some((suffix) => suffix !== '' && pattern.test(digits + suffix)) ? 'partial' : 'no'
}

function internationalRest(digits: string, source: string | undefined) {
  const pattern = source ? regex(source, true) : null
  if (!pattern) {
    return null
  }
  for (let length = 1; length < digits.length; length += 1) {
    if (pattern.test(digits.slice(0, length))) {
      return digits.slice(length)
    }
  }
  return null
}

/**
 * A national number without the region's trunk prefix. A prefix read by a transform rule is kept:
 * its digits belong to the number.
 */
export function stripPhoneInputNationalPrefix(digits: string, region: PhoneInputRegion | null) {
  if (!region || region.nationalPrefixTransformRule) {
    return digits
  }
  const source = region.nationalPrefixForParsing ?? region.nationalPrefix
  if (!source) {
    return digits
  }
  const pattern = regex(source, false)
  const match = pattern?.exec(digits)
  if (
    !match ||
    match[0] === '' ||
    match[0].length >= digits.length ||
    (match.length > 1 && match[1])
  ) {
    return digits
  }
  return digits.slice(match[0].length)
}

/**
 * What the Input holds: `+` and the digits of an international number, or the digits of a
 * national one, which the region's calling code completes.
 */
export interface PhoneInputEntry {
  international: boolean
  digits: string
}

/** The entry's number: calling code, national number and region. */
export interface PhoneInputNumber {
  callingCode: string | null
  nationalNumber: string
  region: string | null
}

export function readPhoneInputEntry(
  entry: PhoneInputEntry,
  country: string | null,
  metadata: PhoneInputMetadata,
): PhoneInputNumber {
  if (!entry.international) {
    const region = regionOf(country, metadata)
    const held = region && prefixState(entry.digits, region.internationalPrefix) !== 'no'
    return {
      callingCode: region?.callingCode ?? null,
      nationalNumber: held ? '' : stripPhoneInputNationalPrefix(entry.digits, region),
      region: region ? country : null,
    }
  }
  const callingCode = getPhoneInputCallingCode(entry.digits, metadata)
  if (!callingCode) {
    return { callingCode: null, nationalNumber: '', region: null }
  }
  const nationalNumber = entry.digits.slice(callingCode.length)
  return {
    callingCode,
    nationalNumber,
    region: getPhoneInputRegion(callingCode, nationalNumber, metadata, country),
  }
}

/** The E.164 value of an entry, `''` without national digits. */
export function getPhoneInputEntryValue(
  entry: PhoneInputEntry,
  country: string | null,
  metadata: PhoneInputMetadata,
) {
  if (entry.international) {
    return entry.digits === '' ? '' : `+${entry.digits}`
  }
  const number = readPhoneInputEntry(entry, country, metadata)
  if (number.nationalNumber === '' || number.callingCode === null) {
    return ''
  }
  return `+${number.callingCode}${number.nationalNumber}`
}

/** The region data for a number: the region's, or the data of its calling code's group. */
function dataFor(number: PhoneInputNumber, metadata: PhoneInputMetadata) {
  if (number.region) {
    return metadata[number.region] ?? null
  }
  if (number.callingCode) {
    const nonGeographic = metadata[`+${number.callingCode}`]
    return nonGeographic ?? mainOf(number.callingCode, metadata) ?? null
  }
  return null
}

/** The details of an entry's number for the change events. */
export function getPhoneInputNumberDetails(
  entry: PhoneInputEntry,
  country: string | null,
  metadata: PhoneInputMetadata,
  formattedValue: string,
): PhoneInputNumberDetails {
  const number = readPhoneInputEntry(entry, country, metadata)
  const data = number.callingCode ? dataFor(number, metadata) : null
  const empty = entry.digits === ''
  const lengthError = empty ? null : getPhoneInputLengthError(number.nationalNumber, data)
  return {
    country: number.region,
    callingCode: number.callingCode,
    nationalNumber: number.nationalNumber,
    formattedValue,
    possible: !empty && lengthError === null,
    lengthError,
  }
}

interface Template {
  groups: { min: number; max: number }[]
  pattern: RegExp
  format: PhoneInputNumberFormat
}

const templates = new WeakMap<object, Template | null>()

function templateOf(format: PhoneInputNumberFormat): Template | null {
  let template = templates.get(format)
  if (template !== undefined) {
    return template
  }
  template = null
  const groups: { min: number; max: number }[] = []
  const source = format.pattern.replace(/\(\\d(?:\{(\d+)(?:,(\d+))?\})?\)/g, (_, min, max) => {
    const low = min === undefined ? 1 : Number(min)
    groups.push({ min: low, max: max === undefined ? low : Number(max) })
    return ''
  })
  const pattern = source === '' && groups.length > 0 ? regex(format.pattern, true) : null
  if (pattern) {
    template = { groups, pattern, format }
  }
  templates.set(format, template)
  return template
}

/** The text of a format with `$1`… in order, each group once, else `null`. */
function sequential(text: string, count: number) {
  const order = [...text.matchAll(/\$(\d)/g)].map((match) => Number(match[1]))
  return order.length === count && order.every((group, index) => group === index + 1)
}

function formatsOf(region: PhoneInputRegion | null, metadata: PhoneInputMetadata) {
  if (!region) {
    return []
  }
  return region.formats ?? mainOf(region.callingCode, metadata)?.formats ?? []
}

/** The format a national number takes: by its leading digits, then by its length. */
function chooseFormat(nationalNumber: string, formats: readonly PhoneInputNumberFormat[]) {
  const length = nationalNumber.length
  if (length < 3) {
    return null
  }
  let fit: { template: Template; sizes: number[] } | null = null
  for (const format of formats) {
    const leading = format.leadingDigits
    if (leading && leading.length > 0) {
      const pattern = regex(leading[Math.min(length - 3, leading.length - 1)], false)
      if (!pattern?.test(nationalNumber)) {
        continue
      }
    }
    const template = templateOf(format)
    if (!template) {
      continue
    }
    const match = template.pattern.exec(nationalNumber)
    if (match) {
      return { template, sizes: match.slice(1).map((group) => group.length) }
    }
    const capacity = template.groups.reduce((sum, group) => sum + group.max, 0)
    if (!fit && capacity >= length) {
      fit = { template, sizes: template.groups.map((group) => group.max) }
    }
  }
  return fit
}

function escape(text: string) {
  return Array.from(text, (char) => `\\${char}`).join('')
}

/** The national text of a format: its rule's prefix and the national format, else `null`. */
function nationalText(format: PhoneInputNumberFormat, region: PhoneInputRegion) {
  const rule =
    region.nationalPrefix || region.nationalPrefixForParsing ? format.nationalPrefixRule : undefined
  if (!rule) {
    return format.format
  }
  return format.format.replace('$1', rule)
}

export interface PhoneInputMask {
  key: string
  mask: MaskedInputParsedMask
  number: PhoneInputNumber
  /** The region data the number is formatted by. */
  data: PhoneInputRegion | null
}

const masks = new Map<string, MaskedInputParsedMask>()

function parsed(source: string) {
  let mask = masks.get(source)
  if (!mask) {
    mask = parseMaskedInputMask(source)
    if (masks.size > 512) {
      masks.clear()
    }
    masks.set(source, mask)
  }
  return mask
}

function slots(count: number) {
  return '9'.repeat(Math.max(0, count))
}

function grouped(text: string, sizes: number[]) {
  let index = 0
  return text.replace(/\$(\d)/g, () => slots(sizes[index++]))
}

/**
 * The mask the Input's digits are placed by: `+`, the calling code and the international format
 * for an international entry; the national number in its region's international or national
 * format otherwise; ungrouped where no format fits, up to the region's longest number.
 */
export function getPhoneInputMask(
  entry: PhoneInputEntry,
  country: string | null,
  metadata: PhoneInputMetadata,
  format: PhoneInputFormat,
): PhoneInputMask {
  const number = readPhoneInputEntry(entry, country, metadata)
  const data = number.callingCode ? dataFor(number, metadata) : regionOf(country, metadata)
  const formats = formatsOf(data, metadata)
  const max = getPhoneInputMaxLength(data)
  const national = !entry.international && format === 'national'
  let body = ''
  let count = 0
  const nsn = number.nationalNumber
  const chosen = data ? chooseFormat(nsn, formats) : null
  if (chosen && data) {
    const { template, sizes } = chosen
    const intl = template.format.intlFormat ?? template.format.format
    let text = national ? nationalText(template.format, data) : intl
    if (!sequential(text, sizes.length)) {
      text = sequential(intl, sizes.length) ? intl : ''
    }
    if (text !== '') {
      body = text
        .split(/(\$\d)/)
        .map((piece) => (/^\$\d$/.test(piece) ? piece : escape(piece)))
        .join('')
      body = grouped(body, sizes)
      count = sizes.reduce((sum, size) => sum + size, 0)
    }
  }
  const prefix = data?.nationalPrefix
  if (
    body === '' &&
    national &&
    prefix &&
    formats.some((option) => option.nationalPrefixRule?.startsWith(prefix))
  ) {
    body = escape(prefix)
  }
  const nationalLength = entry.international ? nsn.length : entry.digits.length
  body += slots(Math.max(max, nationalLength) - count)
  let source: string
  if (entry.international) {
    source = number.callingCode
      ? `\\+${slots(number.callingCode.length)} ${body}`
      : `\\+${slots(3 + PHONE_INPUT_MAX_DIGITS)}`
  } else {
    source = body
  }
  return { key: source, mask: parsed(source), number, data }
}

function regionalIndicator(char: string) {
  return String.fromCodePoint(0x1f1e6 + char.charCodeAt(0) - 65)
}

/** The flag of a region as its two regional indicators; `''` for anything else. */
export function getPhoneInputFlag(region: string | null | undefined) {
  if (!region || !/^[A-Z]{2}$/.test(region)) {
    return ''
  }
  return regionalIndicator(region[0]) + regionalIndicator(region[1])
}

const displayNames = new Map<string, Intl.DisplayNames | null>()

function namesFor(locale: Intl.LocalesArgument) {
  const key = Array.isArray(locale) ? locale.join(',') : String(locale ?? '')
  let names = displayNames.get(key)
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames(locale as string | string[] | undefined, { type: 'region' })
    } catch {
      names = null
    }
    displayNames.set(key, names)
  }
  return names
}

export type PhoneInputCountryNameGetter = (
  region: string,
  locale: Intl.LocalesArgument,
) => string | undefined

/** A region's name: `getCountryName`'s, else `Intl.DisplayNames`', else its code. */
export function getPhoneInputCountryName(
  region: string,
  locale?: Intl.LocalesArgument,
  getCountryName?: PhoneInputCountryNameGetter,
) {
  const own = getCountryName?.(region, locale)
  if (own) {
    return own
  }
  try {
    return namesFor(locale)?.of(region) ?? region
  } catch {
    return region
  }
}

export interface PhoneInputCountry {
  region: string
  callingCode: string
  name: string
  flag: string
}

const collators = new Map<string, Intl.Collator>()

function collatorFor(locale: Intl.LocalesArgument, options: Intl.CollatorOptions = {}) {
  const key = `${Array.isArray(locale) ? locale.join(',') : String(locale ?? '')}|${JSON.stringify(options)}`
  let collator = collators.get(key)
  if (!collator) {
    collator = new Intl.Collator(locale as string | string[] | undefined, options)
    collators.set(key, collator)
  }
  return collator
}

/** The regions of the data, sorted by their names in `locale`; non-geographic codes are left out. */
export function getPhoneInputCountries(
  metadata: PhoneInputMetadata,
  locale?: Intl.LocalesArgument,
  getCountryName?: PhoneInputCountryNameGetter,
): PhoneInputCountry[] {
  const collator = collatorFor(locale)
  return Object.keys(metadata)
    .filter((id) => !id.startsWith('+') && metadata[id]?.callingCode)
    .map((region) => ({
      region,
      callingCode: metadata[region].callingCode,
      name: getPhoneInputCountryName(region, locale, getCountryName),
      flag: getPhoneInputFlag(region),
    }))
    .sort((a, b) => collator.compare(a.name, b.name) || a.region.localeCompare(b.region))
}

/**
 * Whether a region matches the search: its name in `locale` or in English, its code, or its
 * calling code (`+90`, `90`), ignoring case and accents.
 */
export function matchPhoneInputCountry(
  region: string,
  query: string,
  metadata: PhoneInputMetadata,
  locale?: Intl.LocalesArgument,
  getCountryName?: PhoneInputCountryNameGetter,
) {
  const text = query.trim()
  if (text === '') {
    return true
  }
  const code = metadata[region]?.callingCode
  const digits = text.replace(/^\+/, '')
  if (code && /^\d+$/.test(digits) && code.startsWith(digits)) {
    return true
  }
  if (text.length === 2 && region.toLowerCase() === text.toLowerCase()) {
    return true
  }
  const collator = collatorFor(locale, { sensitivity: 'base' })
  const contains = (name: string) => {
    for (let index = 0; index + text.length <= name.length; index += 1) {
      if (collator.compare(name.slice(index, index + text.length), text) === 0) {
        return true
      }
    }
    return false
  }
  return (
    contains(getPhoneInputCountryName(region, locale, getCountryName)) ||
    contains(getPhoneInputCountryName(region, 'en'))
  )
}

export interface PhoneInputParseOptions {
  /** The region a number without `+` belongs to. */
  country?: string | null | undefined
  /** Whether text beginning with `+` stays international (the Input's typing), else national. */
  keepInternational?: boolean | undefined
}

/** Reads a typed, pasted or stored text as one number: `+` or an international prefix first. */
export function parsePhoneInputEntry(
  text: string,
  metadata: PhoneInputMetadata,
  options: PhoneInputParseOptions = {},
): { entry: PhoneInputEntry; country: string | null } {
  const ascii = toAsciiDigits(text)
  const plus = /^[^\d]*\+/.test(ascii)
  const digits = digitsOf(ascii)
  const current = options.country ?? null
  const region = regionOf(current, metadata)
  let international = plus
  let rest = digits
  if (!plus && region) {
    const after = internationalRest(digits, region.internationalPrefix)
    if (after !== null) {
      international = true
      rest = after
    }
  }
  if (!international) {
    if (!region) {
      return { entry: { international: true, digits }, country: current }
    }
    return {
      entry: { international: false, digits: stripPhoneInputNationalPrefix(digits, region) },
      country: current,
    }
  }
  const number = readPhoneInputEntry({ international: true, digits: rest }, current, metadata)
  if (number.region && !options.keepInternational) {
    return {
      entry: { international: false, digits: number.nationalNumber },
      country: number.region,
    }
  }
  return {
    entry: { international: true, digits: rest },
    country: number.callingCode ? number.region : current,
  }
}

/**
 * Normalizes typed digits: an international prefix becomes `+`, the region's trunk prefix is
 * dropped once a digit follows it, and digits with no region are international.
 */
export function normalizePhoneInputEntry(
  entry: PhoneInputEntry,
  country: string | null,
  metadata: PhoneInputMetadata,
): PhoneInputEntry {
  if (entry.international) {
    return entry
  }
  const region = regionOf(country, metadata)
  if (!region) {
    return entry.digits === '' ? entry : { international: true, digits: entry.digits }
  }
  const state = prefixState(entry.digits, region.internationalPrefix)
  if (state === 'full') {
    return {
      international: true,
      digits: internationalRest(entry.digits, region.internationalPrefix) ?? entry.digits,
    }
  }
  if (state === 'partial') {
    return entry
  }
  return { international: false, digits: stripPhoneInputNationalPrefix(entry.digits, region) }
}

/** An entry from an E.164 value: national digits when `country` or the value's code names it. */
export function getPhoneInputValueEntry(
  value: string,
  country: string | null,
  metadata: PhoneInputMetadata,
): { entry: PhoneInputEntry; country: string | null } {
  const digits = digitsOf(value)
  if (digits === '') {
    return { entry: { international: false, digits: '' }, country }
  }
  if (!/^\s*\+/.test(value)) {
    return parsePhoneInputEntry(value, metadata, { country })
  }
  const number = readPhoneInputEntry({ international: true, digits }, country, metadata)
  if (number.region) {
    return {
      entry: { international: false, digits: number.nationalNumber },
      country: number.region,
    }
  }
  return {
    entry: { international: true, digits },
    country: number.callingCode && number.callingCode !== '' ? null : country,
  }
}

export interface PhoneInputFormatOptions {
  format?: PhoneInputFormat | undefined
}

/** The text of an E.164 value: `+90 532 123 45 67`, or `0532 123 45 67` under `'national'`. */
export function formatPhoneInput(
  value: string,
  metadata: PhoneInputMetadata,
  options: PhoneInputFormatOptions = {},
) {
  const digits = digitsOf(value)
  if (digits === '') {
    return ''
  }
  const read = getPhoneInputValueEntry(value, null, metadata)
  const national = options.format === 'national' && !read.entry.international
  const entry = national ? read.entry : { international: true, digits }
  const { mask } = getPhoneInputMask(
    entry,
    read.country,
    metadata,
    options.format ?? 'international',
  )
  return formatPhoneInputText(entry, mask)
}

/** The Input's text of an entry under its mask. */
export function formatPhoneInputText(entry: PhoneInputEntry, mask: MaskedInputParsedMask) {
  if (entry.international && entry.digits === '') {
    return '+'
  }
  return formatMaskedInputValue(entry.digits, mask.parts).text
}

export interface PhoneInputParsed {
  value: string
  country: string | null
  possible: boolean
}

/** Reads a number as the Input reads a paste: `{ value, country, possible }`. */
export function parsePhoneInput(
  text: string,
  metadata: PhoneInputMetadata,
  options: { country?: string | null | undefined } = {},
): PhoneInputParsed {
  const { entry, country } = parsePhoneInputEntry(text, metadata, { country: options.country })
  const value = getPhoneInputEntryValue(entry, country, metadata)
  const details = getPhoneInputNumberDetails(entry, country, metadata, '')
  return {
    value,
    country: details.country ?? (entry.international ? null : country),
    possible: details.possible,
  }
}

const hidden = () => null

export const phoneInputStateAttributes: StateAttributesMapping<PhoneInputRootState> = {
  value: hidden,
  formattedValue: hidden,
  ...fieldValidityMapping,
}
