interface OTPValidationConfig {
  slotPattern: string
  getRootPattern: (length: number) => string
  regexp: RegExp
  inputMode: 'numeric' | 'text'
}

export type OTPValidationType = 'numeric' | 'alpha' | 'alphanumeric' | 'none'

const OTP_VALIDATION_CONFIG: Record<Exclude<OTPValidationType, 'none'>, OTPValidationConfig> = {
  numeric: {
    slotPattern: '\\d{1}',
    getRootPattern: (length) => `\\d{${length}}`,
    regexp: /[^\d]/g,
    inputMode: 'numeric',
  },
  alpha: {
    slotPattern: '[a-zA-Z]{1}',
    getRootPattern: (length) => `[a-zA-Z]{${length}}`,
    regexp: /[^a-zA-Z]/g,
    inputMode: 'text',
  },
  alphanumeric: {
    slotPattern: '[a-zA-Z0-9]{1}',
    getRootPattern: (length) => `[a-zA-Z0-9]{${length}}`,
    regexp: /[^a-zA-Z0-9]/g,
    inputMode: 'text',
  },
}

export function getOTPValidationConfig(validationType: OTPValidationType) {
  if (validationType === 'none') {
    return null
  }

  return OTP_VALIDATION_CONFIG[validationType]
}

export function stripOTPWhitespace(value: string | null | undefined) {
  return (value ?? '').replace(/\s/g, '')
}

function applyOTPValidation(value: string, validation: OTPValidationConfig | null) {
  return validation ? value.replace(validation.regexp, '') : value
}

/**
 * Normalizes user-entered OTP text by stripping whitespace, applying validation and custom
 * normalization, and clamping the final value to the configured slot count.
 */
export function normalizeOTPValueWithDetails(
  value: string | null | undefined,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
): readonly [value: string, didRejectCharacters: boolean] {
  const strippedValue = stripOTPWhitespace(value)
  const validation = getOTPValidationConfig(validationType)
  let normalizedValue = applyOTPValidation(strippedValue, validation)
  let didRejectCharacters = strippedValue.length > normalizedValue.length

  if (normalizeValue) {
    const customNormalizedValue = normalizeValue(normalizedValue)
    didRejectCharacters ||= normalizedValue.length > customNormalizedValue.length
    normalizedValue = applyOTPValidation(customNormalizedValue, validation)
    didRejectCharacters ||= customNormalizedValue.length > normalizedValue.length
  }

  // Slice by Unicode code points so multi-byte characters do not split across OTP slots.
  const maxLength = length < 0 ? 0 : length
  const normalizedCharacters = Array.from(normalizedValue)

  return [
    normalizedCharacters.slice(0, maxLength).join(''),
    didRejectCharacters || normalizedCharacters.length > maxLength,
  ]
}

export function normalizeOTPValue(
  value: string | null | undefined,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
) {
  return normalizeOTPValueWithDetails(value, length, validationType, normalizeValue)[0]
}

/**
 * Replaces characters starting at the provided slot index, then re-normalizes the final OTP value
 * so paste and multi-character edits stay contiguous and length-bounded.
 */
export function replaceOTPValue(
  currentValue: string,
  index: number,
  nextValue: string,
  length: number,
  validationType: OTPValidationType,
  normalizeValue?: ((value: string) => string) | undefined,
) {
  const normalizedValue = normalizeOTPValue(nextValue, length, validationType, normalizeValue)
  const slots = Array.from(currentValue)
  const prefix = slots.slice(0, index).join('')
  const suffix = slots.slice(index + Array.from(normalizedValue).length).join('')

  return normalizeOTPValue(
    `${prefix}${normalizedValue}${suffix}`,
    length,
    validationType,
    normalizeValue,
  )
}

export function removeOTPCharacter(currentValue: string, index: number) {
  const slots = Array.from(currentValue)
  if (index < 0 || index >= slots.length) return currentValue
  slots.splice(index, 1)
  return slots.join('')
}

export interface OTPFieldConfig {
  /** The `pattern` of each slot. */
  pattern: string | undefined
  /** The `pattern` of the hidden input, which holds the whole value. */
  hiddenInputPattern: string | undefined
  inputMode: 'numeric' | 'text' | undefined
}

/** The markup constraints a validation type puts on the slots and the hidden input. */
export function getOTPFieldConfig(
  validationType: OTPValidationType,
  length: number,
  inputModeProp: OTPFieldConfig['inputMode'] | string | undefined,
): OTPFieldConfig {
  const config = getOTPValidationConfig(validationType)
  return {
    pattern: config?.slotPattern,
    hiddenInputPattern: config?.getRootPattern(length),
    inputMode: (inputModeProp ?? config?.inputMode) as OTPFieldConfig['inputMode'],
  }
}

export function hasValidOTPLength(length: number) {
  return Number.isInteger(length) && length > 0
}

/** The slot that takes focus: the focused one, else the first empty slot. */
export function getOTPActiveIndex(
  focused: boolean,
  focusedIndex: number,
  valueLength: number,
  length: number,
) {
  return focused
    ? Math.min(focusedIndex, Math.max(length - 1, 0))
    : Math.min(valueLength, length - 1)
}

/** The slot a focus on `index` lands on: no slot past the first empty one takes focus. */
export function getOTPFocusRedirectIndex(index: number, valueLength: number, length: number) {
  return index > valueLength ? Math.min(valueLength, length - 1) : null
}

/** The id of the slot at `index`: the first slot has the root's id. */
export function getOTPInputId(id: string | undefined, index: number) {
  if (id == null) {
    return undefined
  }

  return index === 0 ? id : `${id}-${index + 1}`
}

export interface OTPSetValueOptions {
  value: string
  currentValue: string
  length: number
  validationType: OTPValidationType
  normalizeValue: ((value: string) => string) | undefined
  /** The reason of the change (`input-change`, `input-paste`, `keyboard`, ...). */
  reason: string
}

export interface OTPSetValueResult {
  value: string
  /** Whether the new value equals the current one. */
  unchanged: boolean
  /** Whether this change completes the value (or pastes a complete one). */
  completes: boolean
}

/** Normalizes a new value and decides whether it completes the OTP. */
export function resolveOTPValue(options: OTPSetValueOptions): OTPSetValueResult {
  const { currentValue, length, reason } = options
  const value = normalizeOTPValue(
    options.value,
    length,
    options.validationType,
    options.normalizeValue,
  )
  const canComplete = reason === 'input-change' || reason === 'input-paste'
  const completes =
    canComplete &&
    Array.from(value).length === length &&
    (Array.from(currentValue).length !== length || reason === 'input-paste')

  return { value, unchanged: value === currentValue, completes }
}

export type OTPInputCommitAction =
  /** Nothing to change. */
  | { type: 'none' }
  /** Clear the slot: the typed text was removed. */
  | { type: 'clear-slot'; value: string }
  /** Every typed character was rejected: put the slot's character back. */
  | { type: 'restore-slot' }
  /** Spread the characters from the slot on. */
  | { type: 'replace'; value: string; focusIndex: number }

export interface OTPInputCommit {
  /** Whether characters were rejected, which `onValueInvalid` reports. */
  didRejectCharacters: boolean
  action: OTPInputCommitAction
}

export interface OTPInputCommitOptions {
  rawValue: string
  reason: 'input-change' | 'input-paste'
  value: string
  index: number
  slotValue: string
  length: number
  validationType: OTPValidationType
  normalizeValue: ((value: string) => string) | undefined
}

/** Distributes typed, pasted or auto-filled text over the slots from `index` on. */
export function getOTPInputCommit(options: OTPInputCommitOptions): OTPInputCommit {
  const { rawValue, reason, value, index, slotValue, length, validationType, normalizeValue } =
    options

  const [nextDigits, didRejectCharacters] = normalizeOTPValueWithDetails(
    rawValue,
    length,
    validationType,
    normalizeValue,
  )

  if (nextDigits === '') {
    // Typed input edits the slot in place: clear it, or restore its character when every
    // typed character was rejected. An empty or fully rejected paste changes nothing.
    if (reason === 'input-change') {
      if (rawValue === '') {
        return {
          didRejectCharacters,
          action: { type: 'clear-slot', value: removeOTPCharacter(value, index) },
        }
      }
      if (slotValue !== '') {
        return { didRejectCharacters, action: { type: 'restore-slot' } }
      }
    }
    return { didRejectCharacters, action: { type: 'none' } }
  }

  return {
    didRejectCharacters,
    action: {
      type: 'replace',
      value: replaceOTPValue(value, index, nextDigits, length, validationType, normalizeValue),
      focusIndex: Math.min(index + Array.from(nextDigits).length, length - 1),
    },
  }
}

export type OTPKeyDownAction =
  /** Leave the key to the browser. */
  | { type: 'ignore' }
  /** Move focus to a slot (`null` stays put). The key is consumed. */
  | { type: 'focus'; index: number | null }
  /** Set the value and focus a slot afterwards. The key is consumed. */
  | { type: 'value'; value: string; focusIndex: number }

export interface OTPKeyDownOptions {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  rtl: boolean
  readOnly: boolean
  value: string
  slotValue: string
  index: number
  length: number
  /** The typed text of the slot's input and its selection. */
  inputValue: string
  selectionStart: number | null
  selectionEnd: number | null
}

/** Decides what a key press does in a slot. */
export function getOTPKeyDownAction(options: OTPKeyDownOptions): OTPKeyDownAction {
  const { key, rtl, readOnly, value, slotValue, index, length } = options

  const firstIndex = 0
  const lastIndex = Math.max(length - 1, firstIndex)
  const endTargetIndex = Math.min(Array.from(value).length, lastIndex)
  const hasBoundaryModifier = (options.ctrlKey || options.metaKey) && !options.altKey
  const previousKey = rtl ? 'ArrowRight' : 'ArrowLeft'
  const nextKey = rtl ? 'ArrowLeft' : 'ArrowRight'

  if (key === previousKey) {
    return {
      type: 'focus',
      index: hasBoundaryModifier ? firstIndex : Math.max(firstIndex, index - 1),
    }
  }

  if (key === nextKey) {
    return {
      type: 'focus',
      index: hasBoundaryModifier ? endTargetIndex : Math.min(lastIndex, index + 1),
    }
  }

  if (key === 'Home' || key === 'ArrowUp') {
    return { type: 'focus', index: firstIndex }
  }

  if (key === 'End' || key === 'ArrowDown') {
    return { type: 'focus', index: endTargetIndex }
  }

  if (readOnly) {
    return { type: 'ignore' }
  }

  if (key === 'Backspace' && hasBoundaryModifier) {
    return { type: 'value', value: '', focusIndex: firstIndex }
  }

  if (key === 'Delete') {
    return { type: 'value', value: removeOTPCharacter(value, index), focusIndex: index }
  }

  const fullSelection =
    options.selectionStart === 0 && options.selectionEnd === options.inputValue.length

  if (Array.from(key).length === 1 && fullSelection && slotValue === key) {
    return { type: 'focus', index: index < length - 1 ? index + 1 : null }
  }

  if (key === 'Backspace') {
    const targetIndex = Math.max(firstIndex, index - 1)
    const deleteIndex = slotValue === '' ? targetIndex : index
    return {
      type: 'value',
      value: removeOTPCharacter(value, deleteIndex),
      focusIndex: targetIndex,
    }
  }

  return { type: 'ignore' }
}

/** Joins space-separated id lists without repeating an id. */
export function mergeAriaIds(...values: Array<string | undefined>) {
  const ids = values.flatMap((value) => value?.split(/\s+/).filter(Boolean) ?? [])
  return ids.length > 0 ? Array.from(new Set(ids)).join(' ') : undefined
}

/** The slot-specific part of an input's state. */
export function getOTPInputStateParts(value: string, index: number) {
  return { value, index, filled: value !== '' }
}
