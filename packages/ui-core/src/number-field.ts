import {
  ANY_MINUS_DETECT_RE,
  ANY_MINUS_RE,
  ANY_PLUS_DETECT_RE,
  ANY_PLUS_RE,
  BASE_NON_NUMERIC_SYMBOLS,
  FORMAT_CONTROL_DETECT_RE,
  MINUS_SIGNS_WITH_ASCII,
  PERCENTAGES,
  PERMILLE,
  PLUS_SIGNS_WITH_ASCII,
  SPACE_SEPARATOR_RE,
  getAllFormatParts,
  getLocaleDigits,
  getNumberLocaleDetails,
  isNumeralChar,
  parseNumber,
} from './number-parse'
import {
  hasNumberFormatRoundingOptions,
  removeFloatingPointErrors,
  toValidatedNumber,
} from './number-validate'
import { formatNumber } from './range'

export * from './number-parse'
export * from './number-validate'

/** The delay between the repeated steps of a press-and-hold. */
export const CHANGE_VALUE_TICK_DELAY = 60
/** The delay before a press-and-hold starts repeating. */
export const START_AUTO_CHANGE_DELAY = 400

export type NumberFieldDirection = -1 | 1

export type NumberFieldInputMode = 'numeric' | 'decimal' | 'text'

/** The modifier keys that pick the step size. */
export interface NumberFieldKeyState {
  altKey?: boolean | undefined
  shiftKey?: boolean | undefined
}

export interface NumberFieldSteps {
  /** The base step, already resolved from `'any'`. */
  step: number
  smallStep: number
  largeStep: number
}

export interface NumberFieldRange {
  minWithDefault: number
  maxWithDefault: number
  minWithZeroDefault: number
}

/** `step="any"` steps by `1` when stepping interactively. */
export function resolveNumberFieldStep(step: number | 'any') {
  return step === 'any' ? 1 : step
}

export function getNumberFieldRange(
  min: number | undefined,
  max: number | undefined,
): NumberFieldRange {
  return {
    minWithDefault: min ?? Number.MIN_SAFE_INTEGER,
    maxWithDefault: max ?? Number.MAX_SAFE_INTEGER,
    minWithZeroDefault: min ?? 0,
  }
}

/** The amount one step moves the value: alt picks the small step, shift the large one. */
export function getNumberFieldStepAmount(
  event: NumberFieldKeyState | undefined,
  steps: NumberFieldSteps,
) {
  if (event?.altKey) {
    return steps.smallStep
  }
  if (event?.shiftKey) {
    return steps.largeStep
  }
  return steps.step
}

/**
 * Direct text entry (typing, pasting, clearing, autofill) behaves natively; step-based
 * interactions (keyboard arrows, buttons, wheel, scrub) do not. All direct-entry reasons
 * (`input-change`, `input-clear`, `input-blur`, `input-paste`) share the `input-` prefix.
 */
export function isNumberFieldInputReason(reason: string) {
  return reason.startsWith('input-') || reason === 'none'
}

export interface ResolveNumberFieldValueOptions {
  /** The value to store, before clamping and snapping. */
  value: number | null
  /** The value currently stored. */
  currentValue: number | null
  reason: string
  /** The step direction when the change is a step. */
  direction?: NumberFieldDirection | undefined
  keyState?: NumberFieldKeyState | undefined
  steps: NumberFieldSteps
  range: NumberFieldRange
  format: Intl.NumberFormatOptions | undefined
  snapOnStep: boolean
  allowOutOfRange: boolean
  /** Whether the visible text holds an edit that is not yet synced from the value. */
  hasManualInput: boolean
}

export interface ResolvedNumberFieldValue {
  value: number | null
  /** Whether `onValueChange` is called and the value stored. */
  shouldFireChange: boolean
}

/** Validates (clamps, snaps, rounds) a value and decides whether the change is reported. */
export function resolveNumberFieldValue(
  options: ResolveNumberFieldValueOptions,
): ResolvedNumberFieldValue {
  const { value, currentValue, reason, direction, keyState, steps, range } = options

  const isInputReason = isNumberFieldInputReason(reason)

  // Only allow out-of-range values for direct text entry. Step-based interactions still clamp.
  const shouldClampValue = !options.allowOutOfRange || !isInputReason

  const validatedValue = toValidatedNumber(
    value,
    direction ? getNumberFieldStepAmount(keyState, steps) * direction : undefined,
    range.minWithDefault,
    range.maxWithDefault,
    range.minWithZeroDefault,
    options.format,
    options.snapOnStep,
    keyState?.altKey ?? false,
    shouldClampValue,
  )

  // Notify about a change even when the numeric value is unchanged for input reasons: the
  // typed text may clamp/snap to the current value, or differ while validation normalizes
  // it back to the existing value.
  const shouldFireChange =
    validatedValue !== currentValue ||
    (isInputReason && (value !== currentValue || options.hasManualInput))

  return { value: validatedValue, shouldFireChange }
}

/** The value one step from `previous`, or `0` to seed an empty field. */
export function getSteppedValue(
  previous: number | null | undefined,
  amount: number,
  direction: NumberFieldDirection,
) {
  return typeof previous === 'number' ? previous + amount * direction : 0
}

/** Whether the increment (or decrement) button sits at the end of the range. */
export function isNumberFieldAtBoundary(
  value: number | null,
  isIncrement: boolean,
  range: Pick<NumberFieldRange, 'minWithDefault' | 'maxWithDefault'>,
) {
  return (
    value != null && (isIncrement ? value >= range.maxWithDefault : value <= range.minWithDefault)
  )
}

/**
 * The iOS numeric software keyboard has no minus key, so negative ranges use the default
 * keyboard; ranges without negatives use `decimal` when it is available.
 */
export function getNumberFieldInputMode(
  isIOS: boolean,
  minWithDefault: number,
): NumberFieldInputMode {
  if (!isIOS) {
    return 'numeric'
  }
  return minWithDefault >= 0 ? 'decimal' : 'text'
}

/** The text of a value in the input. */
export function formatNumberFieldValue(
  value: number | null,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  return formatNumber(value, locale, format)
}

/** The characters the input accepts while typing, derived from the locale and format. */
export function getAllowedNonNumericKeys(
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
  minWithDefault: number,
  allowOutOfRange: boolean,
) {
  const parts = getAllFormatParts(locale, format)
  const formatStyle = format?.style

  const keys = new Set<string>(BASE_NON_NUMERIC_SYMBOLS)
  const addAll = (chars: readonly string[]) => chars.forEach((char) => keys.add(char))

  // Integer formats omit the decimal from `parts`, so fall back to the locale's separator in that
  // case; it must stay typeable regardless of whether the format renders a fraction.
  const decimal =
    parts.find((part) => part.type === 'decimal')?.value ??
    getNumberLocaleDetails(locale, format).decimal
  keys.add(decimal!)

  // Allow every non-digit character the formatter renders — separators, currency symbols, units
  // (e.g. `km/h`, `°C`), exponent separators, and locale literals — decomposed per character
  // because the input validates the typed string one character at a time. Deriving these from
  // the formatter covers multi-character and locale-specific symbols of every part type
  // uniformly. `compact` suffixes (e.g. `K`/`M`) are excluded because `parseNumber` can't reverse
  // them, so allowing them would yield a silently incorrect value.
  parts.forEach((part) => {
    if (
      part.type === 'integer' ||
      part.type === 'fraction' ||
      part.type === 'exponentInteger' ||
      part.type === 'compact'
    ) {
      return
    }
    addAll(Array.from(part.value))
    if (SPACE_SEPARATOR_RE.test(part.value)) {
      keys.add(' ')
    }
  })
  // Digits follow the locale's numbering system, such as `১২` in bn-BD
  addAll(getLocaleDigits(locale, format))

  const allowPercentSymbols =
    formatStyle === 'percent' || (formatStyle === 'unit' && format?.unit === 'percent')
  const allowPermilleSymbols =
    formatStyle === 'percent' || (formatStyle === 'unit' && format?.unit === 'permille')

  // Tolerate percent/permille variants the formatter doesn't emit but users may type or paste.
  if (allowPercentSymbols) {
    addAll(PERCENTAGES)
  }
  if (allowPermilleSymbols) {
    addAll(PERMILLE)
  }

  // Allow plus sign in all cases; minus sign when negatives are valid, or when out-of-range
  // entry is allowed so native underflow validation can be triggered from the keyboard.
  // Exponent notations already allow it above for negative exponents (`2E-2`).
  addAll(PLUS_SIGNS_WITH_ASCII)
  if (minWithDefault < 0 || allowOutOfRange) {
    addAll(MINUS_SIGNS_WITH_ASCII)
    // Accounting formats show negatives in parentheses, such as `($1.00)`
    if (format?.currencySign === 'accounting') {
      addAll(['(', ')'])
    }
  }

  return keys
}

export type NumberFieldChangeAction =
  /** The text is empty: clear the value. */
  | { type: 'clear' }
  /** The text holds a character the field never accepts: keep the previous text. */
  | { type: 'reject' }
  /** Show the text; `value` is its parsed number, or `null` while it is not parseable. */
  | { type: 'text'; value: number | null }

/** Decides what a change of the input's text does. */
export function getNumberFieldChangeAction(
  text: string,
  allowedKeys: ReadonlySet<string>,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): NumberFieldChangeAction {
  if (text.trim() === '') {
    return { type: 'clear' }
  }

  // Update the input text immediately and only fire onValueChange if the typed value is
  // currently parseable into a number. This preserves good UX for IME
  // composition/partial input while still providing live numeric updates when possible.
  const isValidCharacterString = Array.from(text).every(
    (ch) =>
      isNumeralChar(ch) ||
      ANY_MINUS_DETECT_RE.test(ch) ||
      allowedKeys.has(ch) ||
      // Bidi/format controls are stripped by `parseNumber`; don't let them reject the string
      // (RTL locales insert them around exponent/currency signs, e.g. scientific notation).
      FORMAT_CONTROL_DETECT_RE.test(ch),
  )

  if (!isValidCharacterString) {
    return { type: 'reject' }
  }

  return { type: 'text', value: parseNumber(text, locale, format) }
}

export type NumberFieldBlurAction =
  /** The text is empty. */
  | { type: 'clear' }
  /** The manual text cannot be parsed: leave it for the user. */
  | { type: 'ignore' }
  | {
      type: 'commit'
      /** The value to commit, rounded when the format asks for it. */
      value: number | null
      /** Whether the stored value changes. */
      shouldUpdateValue: boolean
      /** Whether `onValueCommitted` is called. */
      shouldCommit: boolean
    }

export interface NumberFieldBlurOptions {
  inputValue: string
  value: number | null
  /** Whether the text holds an edit that has not been synced from the value. */
  hadManualInput: boolean
  hadPendingProgrammaticChange: boolean
  locale: Intl.LocalesArgument | undefined
  format: Intl.NumberFormatOptions | undefined
}

/** Decides what blurring the input commits. */
export function getNumberFieldBlurAction(options: NumberFieldBlurOptions): NumberFieldBlurAction {
  const { inputValue, value, hadManualInput, hadPendingProgrammaticChange, locale, format } =
    options

  if (inputValue.trim() === '') {
    return { type: 'clear' }
  }

  // Without a manual edit, the visible text is purely formatted display, so keep the
  // authoritative numeric value rather than re-parsing it: rounded text discards precision,
  // and compact text (`1.2K`) can't be reversed (e.g. focus/blur with no edits, or blur after
  // a programmatic change).
  let committed = hadManualInput ? parseNumber(inputValue, locale, format) : value
  if (hadManualInput && committed === null) {
    return { type: 'ignore' }
  }

  // Explicit rounding options apply to the committed value, whether typed or external. Avoid
  // applying Intl's default precision unless the format opts into rounding.
  if (committed !== null && hasNumberFormatRoundingOptions(format)) {
    committed = removeFloatingPointErrors(committed, format)
  }

  // A `NaN` value never equals itself, so don't treat it as changed on every blur
  const shouldUpdateValue = value !== committed && !Number.isNaN(committed)
  const shouldCommit = hadManualInput || shouldUpdateValue || hadPendingProgrammaticChange

  return { type: 'commit', value: committed, shouldUpdateValue, shouldCommit }
}

export interface NumberFieldPasteResult {
  /** The parsed number of the text after the paste. */
  value: number
  /** The text after the paste. */
  text: string
  /** Where the caret goes: just after the pasted text. */
  caret: number
}

/**
 * Splices pasted text at the caret/selection instead of replacing the entire value, matching
 * native input behavior (pasting "5" into "123|" yields "1235"). `null` when the result is not
 * a number.
 */
export function getNumberFieldPasteResult(
  inputValue: string,
  selectionStart: number,
  selectionEnd: number,
  pastedData: string,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
): NumberFieldPasteResult | null {
  const text = inputValue.slice(0, selectionStart) + pastedData + inputValue.slice(selectionEnd)
  if (format?.notation === 'compact') {
    const keys = getAllowedNonNumericKeys(locale, format, -Infinity, true)
    const action = getNumberFieldChangeAction(text, keys, locale, format)
    if (action.type !== 'text' || action.value === null) return null
    return { value: action.value, text, caret: selectionStart + pastedData.length }
  }
  const value = parseNumber(text, locale, format)
  if (value === null) {
    return null
  }
  return { value, text, caret: selectionStart + pastedData.length }
}

const NAVIGATE_KEYS = new Set([
  'Backspace',
  'Delete',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
  'Enter',
  'Escape',
])

export interface NumberFieldKeyDownOptions {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  /** `event.which === 229`: an IME composition (`isComposing` is unreliable in Safari). */
  isComposition: boolean
  inputValue: string
  selectionStart: number | null
  selectionEnd: number | null
  allowedKeys: ReadonlySet<string>
  locale: Intl.LocalesArgument | undefined
  format: Intl.NumberFormatOptions | undefined
  min: number | undefined
  max: number | undefined
}

export type NumberFieldKeyDownAction =
  /** Leave the key to the browser. */
  | { type: 'ignore' }
  /** Block the key: it is not a character the field accepts. */
  | { type: 'block' }
  | { type: 'step'; direction: NumberFieldDirection }
  /** Home and End jump to the defined bound. */
  | { type: 'boundary'; value: number }

/** Decides what a key press does in the input. */
export function getNumberFieldKeyDownAction(
  options: NumberFieldKeyDownOptions,
): NumberFieldKeyDownAction {
  const { key, inputValue, selectionStart, selectionEnd, allowedKeys, min, max } = options

  let isAllowedNonNumericKey = allowedKeys.has(key)

  const { decimal, currency, percentSign } = getNumberLocaleDetails(options.locale, options.format)

  const isAllSelected = selectionStart === 0 && selectionEnd === inputValue.length

  const selectionContainsIndex = (index: number) =>
    selectionStart != null &&
    selectionEnd != null &&
    index >= selectionStart &&
    index < selectionEnd

  // Only allow a single sign character: permit it when there is no existing sign of either
  // kind, when all text is selected, or when the selection covers the existing sign so it's
  // being replaced.
  const signGroups = [
    [ANY_MINUS_DETECT_RE, ANY_MINUS_RE],
    [ANY_PLUS_DETECT_RE, ANY_PLUS_RE],
  ] as const
  signGroups.forEach(([detectRe, globalRe]) => {
    if (detectRe.test(key) && Array.from(allowedKeys).some((k) => detectRe.test(k))) {
      const existingIndex = inputValue.search(globalRe)
      const isReplacingExisting = existingIndex !== -1 && selectionContainsIndex(existingIndex)
      isAllowedNonNumericKey =
        !(ANY_MINUS_DETECT_RE.test(inputValue) || ANY_PLUS_DETECT_RE.test(inputValue)) ||
        isAllSelected ||
        isReplacingExisting
    }
  })

  // Only allow one of each symbol.
  ;[decimal, currency, percentSign].forEach((symbol) => {
    if (symbol !== undefined && key === symbol) {
      const symbolIndex = inputValue.indexOf(symbol)
      const isSymbolHighlighted = selectionContainsIndex(symbolIndex)
      isAllowedNonNumericKey = symbolIndex === -1 || isAllSelected || isSymbolHighlighted
    }
  })

  const isNavigateKey = NAVIGATE_KEYS.has(key)
  // Alt+ArrowUp/ArrowDown selects smallStep, so don't treat it as a bypass modifier.
  const isStepKey = key === 'ArrowUp' || key === 'ArrowDown'

  if (
    // Allow composition events (e.g., pinyin)
    options.isComposition ||
    (options.altKey && !isStepKey) ||
    options.ctrlKey ||
    options.metaKey ||
    isAllowedNonNumericKey ||
    isNumeralChar(key) ||
    isNavigateKey
  ) {
    return { type: 'ignore' }
  }

  // Home/End jump to the corresponding bound, but only when that bound is defined.
  let boundaryValue: number | null = null
  if (key === 'Home' && min != null) {
    boundaryValue = min
  } else if (key === 'End' && max != null) {
    boundaryValue = max
  }

  // Let the browser handle multi-character keys we don't act on (PageUp, Insert, F-keys,
  // Home/End without min/max); invalid single characters are still blocked.
  if (key.length > 1 && !isStepKey && boundaryValue === null) {
    return { type: 'ignore' }
  }

  if (isStepKey) {
    return { type: 'step', direction: key === 'ArrowUp' ? 1 : -1 }
  }
  if (boundaryValue !== null) {
    return { type: 'boundary', value: boundaryValue }
  }
  return { type: 'block' }
}

export interface NumberFieldWheelInput {
  ctrlKey: boolean
  shiftKey: boolean
  deltaX: number
  deltaY: number
}

/**
 * The step direction of a wheel turn, or `null` when the turn must not change the value (pinch
 * zoom, horizontal gestures, no movement).
 */
export function getNumberFieldWheelDirection(
  input: NumberFieldWheelInput,
): NumberFieldDirection | null {
  // Allow pinch-zooming.
  if (input.ctrlKey) {
    return null
  }

  // Some browsers deliver shift + wheel on the horizontal axis, so there the horizontal
  // delta is the intended vertical one. Touchpads emit sub-pixel noise on the cross axis,
  // so compare the axes rather than requiring an exact zero.
  const isHorizontal = Math.abs(input.deltaX) > Math.abs(input.deltaY)
  const delta = input.shiftKey && isHorizontal ? input.deltaX : input.deltaY

  // Ignore horizontal gestures so the page can scroll instead of scrubbing. Shift is exempt:
  // its gesture is horizontal wherever the browser swaps the axis.
  if (delta === 0 || (!input.shiftKey && isHorizontal)) {
    return null
  }

  return delta > 0 ? -1 : 1
}

export interface NumberFieldScrubStepOptions {
  cumulativeDelta: number
  movementX: number
  movementY: number
  direction: 'horizontal' | 'vertical'
  pixelSensitivity: number
  /** The step amount for the pointer event's modifier keys; read only when a step is due. */
  getStepAmount(): number
}

export interface NumberFieldScrubStep {
  cumulativeDelta: number
  /** Whether the pointer moved far enough to count as a drag. */
  moved: boolean
  /** The step to apply, if any. */
  step: { amount: number; direction: NumberFieldDirection } | null
}

/** Accumulates pointer movement and turns every `pixelSensitivity` pixels into a step. */
export function getNumberFieldScrubStep(
  options: NumberFieldScrubStepOptions,
): NumberFieldScrubStep {
  const { movementX, movementY, direction, pixelSensitivity } = options

  const cumulativeDelta =
    options.cumulativeDelta + (direction === 'vertical' ? movementY : movementX)

  if (Math.abs(cumulativeDelta) < pixelSensitivity) {
    return { cumulativeDelta, moved: false, step: null }
  }

  const dValue = direction === 'vertical' ? -movementY : movementX
  const rawAmount = dValue * options.getStepAmount()

  return {
    cumulativeDelta: 0,
    moved: true,
    step:
      rawAmount !== 0 ? { amount: Math.abs(rawAmount), direction: rawAmount >= 0 ? 1 : -1 } : null,
  }
}

/** Wraps the cursor to the opposite edge when its center crosses a viewport bound. */
export function wrapScrubCursorCoordinate(
  coordinate: number,
  halfSize: number,
  low: number,
  high: number,
) {
  if (coordinate + halfSize < low) {
    return high - halfSize
  }
  if (coordinate + halfSize > high) {
    return low - halfSize
  }
  return coordinate
}

/** Whether the virtual scrub cursor shows. WebKit's pointer lock notice shifts the layout. */
export function shouldRenderScrubCursor(options: {
  isScrubbing: boolean
  isWebKit: boolean
  isTouchInput: boolean
  isPointerLockDenied: boolean
}) {
  return (
    options.isScrubbing &&
    !options.isWebKit &&
    !options.isTouchInput &&
    !options.isPointerLockDenied
  )
}
