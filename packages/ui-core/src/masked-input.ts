import { getHiddenInputStyle, handleHiddenInputInvalid } from './checked-control'
import { toAsciiDigits } from './dateField'
import { REASONS, createChangeEventDetails, createGenericEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { fieldValidityMapping } from './field'
import type { FieldRootState } from './field'
import type { Props, StateAttributesMapping } from './props'

export type MaskedInputMask = string | ReadonlyArray<string | RegExp>
export type MaskedInputMaskProp = MaskedInputMask | ((value: string) => MaskedInputMask)

export interface MaskedInputToken {
  pattern: RegExp
  transform?: ((char: string) => string) | undefined
}

export type MaskedInputTokens = Record<string, MaskedInputToken | undefined>
export type MaskedInputFormValue = 'raw' | 'formatted'

export interface MaskedInputSlot {
  type: 'slot'
  name: string
  pattern: RegExp
  transform: ((char: string) => string) | undefined
  source: string | null
  digit: boolean
  letter: boolean
  upper: boolean
  accept(char: string): string | null
}

export interface MaskedInputLiteral {
  type: 'literal'
  char: string
}

export type MaskedInputPart = MaskedInputSlot | MaskedInputLiteral

export interface MaskedInputParsedMask {
  key: string
  parts: readonly MaskedInputPart[]
  slotCount: number
  digitOnly: boolean
  upperOnly: boolean
  warnings: string[]
}

export type MaskedInputChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.formReset
  | typeof REASONS.none
export type MaskedInputCompleteEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste
export type MaskedInputInvalidEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste

export interface MaskedInputChangeEventDetails extends ChangeEventDetails<MaskedInputChangeEventReason> {
  formattedValue: string
  complete: boolean
}

export interface MaskedInputCompleteEventDetails {
  reason: MaskedInputCompleteEventReason
  event: Event
  formattedValue: string
}

export interface MaskedInputInvalidEventDetails {
  reason: MaskedInputInvalidEventReason
  event: Event
}

export function createMaskedInputChangeDetails(
  reason: MaskedInputChangeEventReason,
  event: Event | undefined,
  formattedValue: string,
  complete: boolean,
): MaskedInputChangeEventDetails {
  return createChangeEventDetails(reason, event, undefined, {
    formattedValue,
    complete,
  }) as MaskedInputChangeEventDetails
}

export function createMaskedInputCompleteDetails(
  reason: MaskedInputCompleteEventReason,
  event: Event | undefined,
  formattedValue: string,
) {
  return createGenericEventDetails(reason, event, {
    formattedValue,
  }) as MaskedInputCompleteEventDetails
}

export function createMaskedInputInvalidDetails(
  reason: MaskedInputInvalidEventReason,
  event: Event | undefined,
) {
  return createGenericEventDetails(reason, event) as MaskedInputInvalidEventDetails
}

export interface MaskedInputRootState extends FieldRootState {
  value: string
  formattedValue: string
  complete: boolean
  readOnly: boolean
  required: boolean
}

export interface MaskedInputGuideState extends MaskedInputRootState {
  typed: string
  remaining: string
}

export const MASKED_INPUT_NO_INPUT_WARNING =
  'MaskedInput: `MaskedInput.Root` has no `MaskedInput.Input`, so the user cannot edit the value ' +
  'and the form only receives its default. Render a `MaskedInput.Input` inside the Root.'

export function getMaskedInputEmptyMaskWarning(mask: string) {
  return (
    `MaskedInput: the \`mask\` ${mask} of \`MaskedInput.Root\` has no slot, so the input ` +
    'accepts nothing. Use `9` for a digit, `a` for a letter, `*` for either, or a RegExp item in ' +
    'an array mask.'
  )
}

export const MASKED_INPUT_UNSTABLE_MASK_WARNING =
  'MaskedInput: the function `mask` of `MaskedInput.Root` returned another mask after two passes ' +
  'over the same edit, ' +
  'so the value may be formatted with a mask it does not settle on. The function must be pure: ' +
  'return the same mask for the same value.'

export const MASKED_INPUT_CONTROLLED_WARNING =
  'MaskedInput: `MaskedInput.Root` was given a `value` without `onValueChange`, so every edit is undone. Pass ' +
  '`onValueChange` to update the value, `defaultValue` for an uncontrolled field, or `readOnly`.'

export function getMaskedInputTypeWarning(type: unknown) {
  return (
    `MaskedInput: \`type="${String(type)}"\` is not supported on \`MaskedInput.Input\`, so it ` +
    'renders `type="text"`. Only `text` and `tel` keep the selection API that places the caret.'
  )
}

export function getMaskedInputInputPropWarning(names: readonly string[]) {
  return (
    `MaskedInput: ${names.map((name) => `\`${name}\``).join(', ')} on \`MaskedInput.Input\` ` +
    `${names.length === 1 ? 'is' : 'are'} not written, since the Root owns the value and the form ` +
    'value. Pass them to `MaskedInput.Root`; the mask decides the length and the pattern.'
  )
}

export function getMaskedInputPatternFlagWarning(name: string) {
  return (
    `MaskedInput: the pattern of the token ${name} in the \`tokens\` of \`MaskedInput.Root\` has a flag other than \`u\` or \`v\`, so the ` +
    'hidden input gets no `pattern` and an incomplete value is not reported as ' +
    '`patternMismatch`. Write the pattern without flags, or with `u` or `v`.'
  )
}

export function getMaskedInputPatternCompileWarning(name: string) {
  return (
    `MaskedInput: the pattern of the token ${name} in the \`tokens\` of \`MaskedInput.Root\` does not compile with the \`v\` flag, which ` +
    'the HTML `pattern` attribute uses, so the hidden input gets no `pattern`. Escape the ' +
    'characters the `v` flag reserves inside character classes.'
  )
}

export function getMaskedInputTokenKeyWarning(key: string) {
  return (
    `MaskedInput: the token key "${key}" is not one character, so it is ignored. A token key ` +
    'names one slot character of the mask string.'
  )
}

export function getMaskedInputPlaceholderCharWarning(char: string) {
  return (
    `MaskedInput: \`placeholderChar="${char}"\` is not one character, so the Guide draws ` +
    'empty slots with its first character. Pass a single character.'
  )
}

export const MASKED_INPUT_ROOT_ONLY_PROPS = [
  'value',
  'defaultValue',
  'onValueChange',
  'name',
  'required',
  'disabled',
  'pattern',
  'minLength',
  'maxLength',
] as const

export function getMaskedInputMisplacedProps(props: Record<string, unknown>) {
  return MASKED_INPUT_ROOT_ONLY_PROPS.filter((name) => props[name] !== undefined)
}

export const DEFAULT_MASKED_INPUT_TOKENS: Readonly<Record<string, MaskedInputToken>> = {
  '9': { pattern: /\d/ },
  a: { pattern: /\p{L}/u },
  '*': { pattern: /[\p{L}\d]/u },
}

const ASCII_DIGITS = Array.from('0123456789')
const ASCII_LETTERS = Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')

function isOneCodePoint(text: string) {
  return text !== '' && Array.from(text).length === 1
}

function compilesWithV(source: string) {
  try {
    return new RegExp(source, 'v') instanceof RegExp
  } catch {
    return false
  }
}

function createSlot(name: string, token: MaskedInputToken): MaskedInputSlot {
  const { pattern, transform } = token
  let anchored: RegExp | null = null
  try {
    anchored = new RegExp(`^(?:${pattern.source})$`, pattern.flags.replace(/[gy]/g, ''))
  } catch {
    anchored = null
  }
  const test = (char: string) => {
    if (anchored) {
      return anchored.test(char)
    }
    pattern.lastIndex = 0
    const match = pattern.exec(char)
    return match !== null && match[0] === char
  }
  const passes = (char: string): string | null => {
    const stored = transform ? transform(char) : char
    return typeof stored === 'string' && isOneCodePoint(stored) && test(stored) ? stored : null
  }
  const letter = ASCII_LETTERS.some((char) => passes(char) !== null)
  const digit = !letter && ASCII_DIGITS.some((char) => passes(char) !== null)
  return {
    type: 'slot',
    name,
    pattern,
    transform,
    source: /^[uv]*$/.test(pattern.flags) ? pattern.source : null,
    digit,
    letter,
    upper: transform !== undefined && transform('a') === 'A',
    accept(char) {
      if (digit) {
        const ascii = toAsciiDigits(char)
        if (isOneCodePoint(ascii)) {
          return passes(ascii)
        }
      }
      return passes(char)
    },
  }
}

function literal(char: string): MaskedInputLiteral {
  return { type: 'literal', char }
}

export function parseMaskedInputMask(
  mask: MaskedInputMask,
  tokens?: MaskedInputTokens | undefined,
): MaskedInputParsedMask {
  const warnings: string[] = []
  const slotsByKey = new Map<string, MaskedInputSlot>()
  const merged: MaskedInputTokens = { ...DEFAULT_MASKED_INPUT_TOKENS, ...tokens }
  for (const key of Object.keys(merged)) {
    const token = merged[key]
    if (!token) {
      continue
    }
    if (!isOneCodePoint(key)) {
      warnings.push(getMaskedInputTokenKeyWarning(key))
      continue
    }
    slotsByKey.set(key, createSlot(key, token))
  }

  const parts: MaskedInputPart[] = []
  let key: string
  if (typeof mask === 'string') {
    key = `s:${mask}`
    const chars = Array.from(mask)
    for (let index = 0; index < chars.length; index += 1) {
      const char = chars[index]
      if (char === '\\') {
        const next = chars[index + 1]
        if (next === undefined) {
          parts.push(literal(char))
        } else {
          parts.push(literal(next))
          index += 1
        }
        continue
      }
      parts.push(slotsByKey.get(char) ?? literal(char))
    }
  } else {
    const items = Array.isArray(mask) ? (mask as ReadonlyArray<string | RegExp>) : []
    key = `a:${items.map((item) => (typeof item === 'string' ? JSON.stringify(item) : String(item))).join(',')}`
    for (const item of items) {
      if (typeof item === 'string') {
        for (const char of Array.from(item)) {
          parts.push(literal(char))
        }
      } else if (item instanceof RegExp) {
        parts.push(createSlot(String(item), { pattern: item }))
      }
    }
  }

  const slots = parts.filter((part): part is MaskedInputSlot => part.type === 'slot')
  if (slots.length === 0) {
    warnings.push(
      getMaskedInputEmptyMaskWarning(
        typeof mask === 'string' ? JSON.stringify(mask) : `[${key.slice(2)}]`,
      ),
    )
  }
  const checked = new Set<string>()
  for (const slot of slots) {
    if (checked.has(slot.name)) {
      continue
    }
    checked.add(slot.name)
    if (slot.source === null) {
      warnings.push(getMaskedInputPatternFlagWarning(slot.name))
    } else if (!compilesWithV(slot.source)) {
      warnings.push(getMaskedInputPatternCompileWarning(slot.name))
    }
  }
  const letters = slots.filter((slot) => slot.letter)

  return {
    key,
    parts,
    slotCount: slots.length,
    digitOnly: slots.length > 0 && slots.every((slot) => slot.digit),
    upperOnly: letters.length > 0 && letters.every((slot) => slot.upper),
    warnings,
  }
}

export function resolveMaskedInputMask(
  mask: MaskedInputMaskProp,
  tokens: MaskedInputTokens | undefined,
  value: string,
): MaskedInputParsedMask {
  return parseMaskedInputMask(typeof mask === 'function' ? mask(value) : mask, tokens)
}

export interface MaskedInputSettled<Result> {
  result: Result
  mask: MaskedInputParsedMask
  unstable: boolean
}

export function settleMaskedInputMask<Result extends { value: string }>(
  resolve: (value: string) => MaskedInputParsedMask,
  candidate: string,
  run: (mask: MaskedInputParsedMask) => Result,
): MaskedInputSettled<Result> {
  const first = resolve(candidate)
  const firstResult = run(first)
  const second = resolve(firstResult.value)
  if (second.key === first.key) {
    return { result: firstResult, mask: first, unstable: false }
  }
  const result = run(second)
  const third = resolve(result.value)
  return { result, mask: second, unstable: third.key !== second.key }
}

function getSlots(parts: readonly MaskedInputPart[]) {
  const slots: MaskedInputSlot[] = []
  const partIndexes: number[] = []
  parts.forEach((part, index) => {
    if (part.type === 'slot') {
      slots.push(part)
      partIndexes.push(index)
    }
  })
  return { slots, partIndexes }
}

export interface MaskedInputFormatted {
  text: string
  complete: boolean
  slotOffsets: number[]
}

export function formatMaskedInputValue(
  value: string,
  parts: readonly MaskedInputPart[],
): MaskedInputFormatted {
  const chars = Array.from(value)
  let text = ''
  let pending = ''
  let slot = 0
  const slotOffsets: number[] = []
  for (const part of parts) {
    if (part.type === 'literal') {
      pending += part.char
      continue
    }
    if (slot < chars.length) {
      text += pending
      pending = ''
      slotOffsets.push(text.length)
      text += chars[slot]
    } else {
      slotOffsets.push(-1)
    }
    slot += 1
  }
  for (let index = 0; index < slotOffsets.length; index += 1) {
    if (slotOffsets[index] === -1) {
      slotOffsets[index] = text.length
    }
  }
  return {
    text,
    complete: slotOffsets.length > 0 && chars.length >= slotOffsets.length,
    slotOffsets,
  }
}

interface Conformed {
  chars: string[]
  rejected: boolean
  filled: number[]
}

function conformChars(
  input: readonly string[],
  parts: readonly MaskedInputPart[],
  startSlot: number,
): Conformed {
  const { slots, partIndexes } = getSlots(parts)
  const chars: string[] = []
  const filled: number[] = []
  let rejected = false
  let slot = startSlot
  let cursor = slot === 0 ? 0 : (partIndexes[slot - 1] ?? parts.length) + 1
  for (const char of input) {
    const end = slot < slots.length ? partIndexes[slot] : parts.length
    let consumed = false
    for (let index = cursor; index < end; index += 1) {
      const part = parts[index]
      if (part.type === 'literal' && part.char === char) {
        cursor = index + 1
        consumed = true
        break
      }
    }
    if (!consumed) {
      const accepted = slot < slots.length ? slots[slot].accept(char) : null
      if (accepted === null) {
        rejected = true
      } else {
        chars.push(accepted)
        cursor = partIndexes[slot] + 1
        slot += 1
      }
    }
    filled.push(chars.length)
  }
  return { chars, rejected, filled }
}

function fitChars(
  input: readonly string[],
  parts: readonly MaskedInputPart[],
  startSlot: number,
  dropMisfits: boolean,
): string[] | null {
  const { slots } = getSlots(parts)
  const chars: string[] = []
  let slot = startSlot
  for (const char of input) {
    const accepted = slot < slots.length ? slots[slot].accept(char) : null
    if (accepted === null) {
      if (!dropMisfits) {
        return null
      }
      continue
    }
    chars.push(accepted)
    slot += 1
  }
  return chars
}

export interface MaskedInputConformOptions {
  normalizeValue?: ((text: string) => string) | undefined
}

export function conformMaskedInputText(
  text: string,
  parts: readonly MaskedInputPart[],
  options: MaskedInputConformOptions = {},
) {
  const normalized = options.normalizeValue ? options.normalizeValue(text) : text
  const conformed = conformChars(Array.from(normalized), parts, 0)
  return { value: conformed.chars.join(''), rejected: conformed.rejected }
}

export function fitMaskedInputValue(
  value: string,
  parts: readonly MaskedInputPart[],
  options: MaskedInputConformOptions = {},
) {
  const normalized = options.normalizeValue ? options.normalizeValue(value) : value
  return (fitChars(Array.from(normalized), parts, 0, true) ?? []).join('')
}

export function readMaskedInputValue(text: string, parts: readonly MaskedInputPart[]) {
  if (text === '') {
    return ''
  }
  const chars = Array.from(text)
  let index = 0
  let value = ''
  for (const part of parts) {
    if (index >= chars.length) {
      break
    }
    if (part.type === 'literal') {
      if (chars[index] !== part.char) {
        return null
      }
    } else {
      if (part.accept(chars[index]) !== chars[index]) {
        return null
      }
      value += chars[index]
    }
    index += 1
  }
  if (index < chars.length || formatMaskedInputValue(value, parts).text !== text) {
    return null
  }
  return value
}

export function getMaskedInputSlotParts(parts: readonly MaskedInputPart[]) {
  return parts.filter((part) => part.type === 'slot')
}

export const MASKED_INPUT_INSERT_TYPES: ReadonlySet<string> = new Set([
  'insertText',
  'insertFromPaste',
  'insertFromDrop',
  'insertReplacementText',
])

export const MASKED_INPUT_DELETE_TYPES: ReadonlySet<string> = new Set([
  'deleteContentBackward',
  'deleteContentForward',
  'deleteContent',
  'deleteWordBackward',
  'deleteWordForward',
  'deleteSoftLineBackward',
  'deleteSoftLineForward',
  'deleteHardLineBackward',
  'deleteHardLineForward',
  'deleteByCut',
  'deleteByDrag',
])

export interface MaskedInputEditOptions {
  text: string
  selectionStart: number
  selectionEnd: number
  inputType: string
  data: string | null | undefined
  parts: readonly MaskedInputPart[]
  overwrite?: boolean | undefined
  normalizeValue?: ((text: string) => string) | undefined
}

export interface MaskedInputEdit {
  value: string
  text: string
  selectionStart: number
  selectionEnd: number
  rejected: boolean
  attempted: string
}

function slotIndexAt(slotOffsets: readonly number[], count: number, offset: number) {
  for (let index = 0; index < count; index += 1) {
    if (slotOffsets[index] >= offset) {
      return index
    }
  }
  return count
}

function groupBounds(partIndexes: readonly number[], index: number) {
  let start = index
  while (start > 0 && partIndexes[start - 1] === partIndexes[start] - 1) {
    start -= 1
  }
  let end = index
  while (end < partIndexes.length - 1 && partIndexes[end + 1] === partIndexes[end] + 1) {
    end += 1
  }
  return { start, end }
}

export function getMaskedInputEdit(options: MaskedInputEditOptions): MaskedInputEdit | null {
  const { inputType, parts } = options
  const isInsert = MASKED_INPUT_INSERT_TYPES.has(inputType)
  if (!isInsert && !MASKED_INPUT_DELETE_TYPES.has(inputType)) {
    return null
  }
  const value =
    readMaskedInputValue(options.text, parts) ?? conformMaskedInputText(options.text, parts).value
  const chars = Array.from(value)
  const formatted = formatMaskedInputValue(value, parts)
  const { text, slotOffsets } = formatted
  const clamp = (offset: number) => Math.max(0, Math.min(text.length, offset))
  let start = clamp(options.selectionStart)
  let end = clamp(options.selectionEnd)
  if (start > end) {
    ;[start, end] = [end, start]
  }
  const { partIndexes } = getSlots(parts)
  const count = chars.length
  const selected: number[] = []
  for (let index = 0; index < count; index += 1) {
    if (slotOffsets[index] >= start && slotOffsets[index] < end) {
      selected.push(index)
    }
  }

  const unchanged = (rejected: boolean, attempted = text): MaskedInputEdit => ({
    value,
    text,
    selectionStart: start,
    selectionEnd: end,
    rejected,
    attempted,
  })
  const result = (next: string[], caretSlot: number | null, caret?: number): MaskedInputEdit => {
    const nextValue = next.join('')
    const nextFormatted = formatMaskedInputValue(nextValue, parts)
    const offset =
      caret === undefined
        ? (nextFormatted.slotOffsets[caretSlot ?? 0] ?? nextFormatted.text.length)
        : Math.min(caret, nextFormatted.text.length)
    return {
      value: nextValue,
      text: nextFormatted.text,
      selectionStart: offset,
      selectionEnd: offset,
      rejected: false,
      attempted: text,
    }
  }
  const remove = (from: number, to: number, caret?: number) => {
    const tail = fitChars(chars.slice(to + 1), parts, from, true) ?? []
    return result([...chars.slice(0, from), ...tail], from, caret)
  }

  if (isInsert) {
    const data = options.data ?? ''
    const attempted = text.slice(0, start) + data + text.slice(end)
    let base = chars
    let slot: number
    if (selected.length > 0) {
      slot = selected[0]
      base = [...chars.slice(0, slot), ...chars.slice(selected[selected.length - 1] + 1)]
    } else {
      slot = slotIndexAt(slotOffsets, count, start)
    }
    const normalized = options.normalizeValue ? options.normalizeValue(data) : data
    const conformed = conformChars(Array.from(normalized), parts, slot)
    const inserted = conformed.chars
    if (inserted.length === 0) {
      if (conformed.rejected) {
        return unchanged(true, attempted)
      }
      if (selected.length === 0) {
        return unchanged(false, attempted)
      }
      return remove(selected[0], selected[selected.length - 1], start)
    }
    let next: string[]
    if (options.overwrite && selected.length === 0) {
      next = [...base.slice(0, slot), ...inserted, ...base.slice(slot + inserted.length)]
    } else {
      const tail = fitChars(base.slice(slot), parts, slot + inserted.length, false)
      if (tail === null) {
        return unchanged(true, attempted)
      }
      next = [...base.slice(0, slot), ...inserted, ...tail]
    }
    const nextValue = next.join('')
    const nextFormatted = formatMaskedInputValue(nextValue, parts)
    const last = slot + inserted.length - 1
    const caret = nextFormatted.slotOffsets[last] + inserted[inserted.length - 1].length
    return {
      value: nextValue,
      text: nextFormatted.text,
      selectionStart: caret,
      selectionEnd: caret,
      rejected: conformed.rejected,
      attempted,
    }
  }

  if (start !== end) {
    if (selected.length === 0) {
      return { ...unchanged(false), selectionEnd: start }
    }
    return remove(selected[0], selected[selected.length - 1], start)
  }

  const backward = inputType.endsWith('Backward')
  if (backward) {
    let index = -1
    for (let candidate = count - 1; candidate >= 0; candidate -= 1) {
      if (slotOffsets[candidate] < start) {
        index = candidate
        break
      }
    }
    if (index < 0) {
      return unchanged(false)
    }
    if (inputType === 'deleteWordBackward') {
      const from = groupBounds(partIndexes, index).start
      return remove(from, index)
    }
    if (inputType === 'deleteSoftLineBackward' || inputType === 'deleteHardLineBackward') {
      return remove(0, index)
    }
    return remove(index, index)
  }

  if (inputType === 'deleteByCut' || inputType === 'deleteByDrag') {
    return unchanged(false)
  }
  const index = slotIndexAt(slotOffsets, count, start)
  if (index >= count) {
    return unchanged(false)
  }
  if (inputType === 'deleteWordForward') {
    return remove(index, Math.min(groupBounds(partIndexes, index).end, count - 1))
  }
  if (inputType === 'deleteSoftLineForward' || inputType === 'deleteHardLineForward') {
    return remove(index, count - 1)
  }
  return remove(index, index)
}

export interface MaskedInputFallbackOptions {
  previousText: string
  text: string
  typed: boolean
  parts: readonly MaskedInputPart[]
  normalizeValue?: ((text: string) => string) | undefined
}

export interface MaskedInputFallback {
  value: string
  text: string
  caret: number
  rejected: boolean
}

export function getMaskedInputFallback(options: MaskedInputFallbackOptions): MaskedInputFallback {
  const { previousText, text, parts, normalizeValue } = options
  const normalized = normalizeValue ? normalizeValue(text) : text
  const conformed = conformChars(Array.from(normalized), parts, 0)
  const value = conformed.chars.join('')
  const formatted = formatMaskedInputValue(value, parts)
  let caret = formatted.text.length
  if (options.typed && normalized === text) {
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
    const codePoints = Array.from(text.slice(0, editEnd)).length
    const filled = codePoints === 0 ? 0 : (conformed.filled[codePoints - 1] ?? 0)
    caret =
      filled === 0 ? 0 : formatted.slotOffsets[filled - 1] + conformed.chars[filled - 1].length
  }
  return { value, text: formatted.text, caret, rejected: conformed.rejected }
}

function escapeLiteral(char: string) {
  return char.replace(/[\^$\\.*+?()[\]{}|/]/g, '\\$&')
}

export function getMaskedInputPattern(
  parts: readonly MaskedInputPart[],
  formValue: MaskedInputFormValue = 'raw',
): string | undefined {
  let last = parts.length - 1
  while (last >= 0 && parts[last].type !== 'slot') {
    last -= 1
  }
  if (last < 0) {
    return undefined
  }
  const items = formValue === 'raw' ? getMaskedInputSlotParts(parts) : parts.slice(0, last + 1)
  let pattern = ''
  let index = 0
  while (index < items.length) {
    const part = items[index]
    if (part.type === 'literal') {
      pattern += escapeLiteral(part.char)
      index += 1
      continue
    }
    if (part.source === null) {
      return undefined
    }
    let next = index + 1
    while (next < items.length) {
      const candidate = items[next]
      if (candidate.type !== 'slot' || candidate.name !== part.name) {
        break
      }
      next += 1
    }
    const run = next - index
    pattern += run === 1 ? `(?:${part.source})` : `(?:${part.source}){${run}}`
    index = next
  }
  return compilesWithV(`^(?:${pattern})$`) ? pattern : undefined
}

export function getMaskedInputMode(parts: readonly MaskedInputPart[]): 'numeric' | 'text' {
  const slots = getMaskedInputSlotParts(parts) as MaskedInputSlot[]
  return slots.length > 0 && slots.every((slot) => slot.digit) ? 'numeric' : 'text'
}

export function getMaskedInputAutoCapitalize(
  parts: readonly MaskedInputPart[],
): 'characters' | 'off' {
  const letters = (getMaskedInputSlotParts(parts) as MaskedInputSlot[]).filter(
    (slot) => slot.letter,
  )
  return letters.length > 0 && letters.every((slot) => slot.upper) ? 'characters' : 'off'
}

export function getMaskedInputGuide(
  value: string,
  parts: readonly MaskedInputPart[],
  placeholderChar: string,
  showRaw = false,
) {
  const count = Array.from(value).length
  const { partIndexes } = getSlots(parts)
  if (showRaw) {
    return {
      typed: value,
      remaining: placeholderChar.repeat(Math.max(0, partIndexes.length - count)),
    }
  }
  const typed = formatMaskedInputValue(value, parts).text
  const from = count === 0 ? 0 : (partIndexes[count - 1] ?? parts.length - 1) + 1
  const remaining = parts
    .slice(from)
    .map((part) => (part.type === 'literal' ? part.char : placeholderChar))
    .join('')
  return { typed, remaining }
}

export function getMaskedInputPlaceholderChar(placeholderChar: string | undefined) {
  const chars = Array.from(placeholderChar ?? '_')
  return chars[0] ?? '_'
}

export function mapMaskedInputCaret(
  offset: number,
  value: string,
  parts: readonly MaskedInputPart[],
  toRaw: boolean,
) {
  const chars = Array.from(value)
  const formatted = formatMaskedInputValue(value, parts)
  if (toRaw) {
    const index = slotIndexAt(formatted.slotOffsets, chars.length, offset)
    return chars.slice(0, index).join('').length
  }
  const index = Array.from(value.slice(0, Math.max(0, offset))).length
  return index < chars.length ? formatted.slotOffsets[index] : formatted.text.length
}

export interface MaskedInputHistorySnapshot {
  value: string
  selectionStart: number
  selectionEnd: number
}

export interface MaskedInputHistoryEntry {
  before: MaskedInputHistorySnapshot
  after: MaskedInputHistorySnapshot
}

export const MASKED_INPUT_HISTORY_LIMIT = 100

export class MaskedInputHistory {
  private entries: MaskedInputHistoryEntry[] = []
  private position = 0

  push(entry: MaskedInputHistoryEntry) {
    this.entries.length = this.position
    this.entries.push(entry)
    if (this.entries.length > MASKED_INPUT_HISTORY_LIMIT) {
      this.entries.shift()
    }
    this.position = this.entries.length
  }

  peekUndo(): MaskedInputHistoryEntry | null {
    return this.entries[this.position - 1] ?? null
  }

  peekRedo(): MaskedInputHistoryEntry | null {
    return this.entries[this.position] ?? null
  }

  undo(): MaskedInputHistoryEntry | null {
    const entry = this.peekUndo()
    if (entry) {
      this.position -= 1
    }
    return entry
  }

  redo(): MaskedInputHistoryEntry | null {
    const entry = this.peekRedo()
    if (entry) {
      this.position += 1
    }
    return entry
  }

  drop() {
    if (this.position > 0) {
      this.entries.splice(this.position - 1, 1)
      this.position -= 1
    }
  }

  clear() {
    this.entries = []
    this.position = 0
  }

  get size() {
    return this.entries.length
  }
}

export interface MaskedInputHistoryKey {
  code: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  apple: boolean
}

export function getMaskedInputHistoryAction(key: MaskedInputHistoryKey): 'undo' | 'redo' | null {
  if (key.altKey) {
    return null
  }
  const modifier = key.apple ? key.metaKey && !key.ctrlKey : key.ctrlKey && !key.metaKey
  if (!modifier) {
    return null
  }
  if (key.code === 'KeyZ') {
    return key.shiftKey ? 'redo' : 'undo'
  }
  if (key.code === 'KeyY' && !key.apple && !key.shiftKey) {
    return 'redo'
  }
  return null
}

export function resolveMaskedInputComplete(options: {
  complete: boolean
  wasComplete: boolean
  reason: string
}) {
  const { complete, wasComplete, reason } = options
  if (!complete || (reason !== REASONS.inputChange && reason !== REASONS.inputPaste)) {
    return false
  }
  return !wasComplete || reason === REASONS.inputPaste
}

export interface MaskedInputFunctionOptions {
  tokens?: MaskedInputTokens | undefined
  normalizeValue?: ((text: string) => string) | undefined
}

export function formatMaskedInput(
  value: string,
  mask: MaskedInputMaskProp,
  options: { tokens?: MaskedInputTokens | undefined } = {},
) {
  const { result, mask: parsed } = settleMaskedInputMask(
    (candidate) => resolveMaskedInputMask(mask, options.tokens, candidate),
    value,
    (resolved) => ({ value: fitMaskedInputValue(value, resolved.parts) }),
  )
  return formatMaskedInputValue(result.value, parsed.parts).text
}

export function conformMaskedInput(
  text: string,
  mask: MaskedInputMaskProp,
  options: MaskedInputFunctionOptions = {},
) {
  return settleMaskedInputMask(
    (candidate) => resolveMaskedInputMask(mask, options.tokens, candidate),
    '',
    (resolved) =>
      conformMaskedInputText(text, resolved.parts, { normalizeValue: options.normalizeValue }),
  ).result.value
}

export type MaskedInputType = 'text' | 'tel'

export function isMaskedInputType(type: unknown): type is MaskedInputType {
  return type === 'text' || type === 'tel'
}

export interface MaskedInputInputPropsOptions {
  type?: string | undefined
  inputMode?: string | undefined
  autoCapitalize?: string | undefined
  autoCorrect?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
  derivedInputMode: string
  derivedAutoCapitalize: string
  required: boolean
}

export function getMaskedInputInputProps(options: MaskedInputInputPropsOptions): Props {
  return {
    type: isMaskedInputType(options.type) ? options.type : 'text',
    inputMode: options.inputMode ?? options.derivedInputMode,
    autoCapitalize: options.autoCapitalize ?? options.derivedAutoCapitalize,
    autoCorrect: options.autoCorrect ?? 'off',
    spellCheck: options.spellCheck ?? false,
    'aria-required': options.required ? true : undefined,
  }
}

export interface MaskedInputHiddenInputPropsOptions {
  inputId: string | undefined
  name: string | undefined
  form: string | undefined
  value: string
  required: boolean
  pattern: string | undefined
  disabled: boolean
  readOnly: boolean
}

export function getMaskedInputHiddenInputProps(options: MaskedInputHiddenInputPropsOptions): Props {
  const { inputId, name } = options
  return {
    type: 'text',
    tabIndex: -1,
    'aria-hidden': true,
    id: inputId && name == null ? `${inputId}-hidden-input` : undefined,
    name,
    form: options.form,
    value: options.value,
    required: options.required,
    pattern: options.pattern,
    disabled: options.disabled,
    readOnly: options.readOnly,
    style: getHiddenInputStyle(name),
    onInvalid: handleHiddenInputInvalid,
  }
}

const hidden = () => null

export const maskedInputStateAttributes: StateAttributesMapping<MaskedInputRootState> = {
  value: hidden,
  formattedValue: hidden,
  ...fieldValidityMapping,
}

export const maskedInputGuideStateAttributes: StateAttributesMapping<MaskedInputGuideState> = {
  value: hidden,
  formattedValue: hidden,
  typed: hidden,
  remaining: hidden,
  readOnly: hidden,
  required: hidden,
  touched: hidden,
  dirty: hidden,
  valid: hidden,
}
