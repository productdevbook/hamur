import {
  backspaceSegment,
  clampFieldDay,
  clearSegment,
  compareFieldValues,
  createChangeEventDetails,
  DEFAULT_FIELD_LABELS,
  dropHiddenParts,
  emptyFieldParts,
  fillFieldParts,
  formatFieldValueText,
  getFieldGroupAriaProps,
  getFieldHiddenInput,
  getFieldSegmentAriaProps,
  getFieldSegments,
  getPlaceholderParts,
  getRangeError,
  getSegmentText,
  isFieldComplete,
  isFieldSeparator,
  isFieldStarted,
  isLocaleRtl,
  isValidDate,
  isWrappingRange,
  isFieldUnitKind,
  normalizeFieldBound,
  normalizeFieldValue,
  PAGE_AMOUNT,
  REASONS,
  parsePastedValue,
  partsFromValue,
  resolveFieldConfig,
  setSegmentToBound,
  stepSegment,
  toAsciiDigits,
  typeCharacter,
  valueFromParts,
} from '@hamur/ui-core'
import type {
  DateFieldAutoComplete,
  DateFieldKind,
  DateFieldLabels,
  DateFieldSegmentRole,
  DateString,
  DurationFieldUnitDisplay,
  DurationLargestUnit,
  FieldChangeReason,
  FieldConfig,
  FieldConfigInput,
  FieldEditableType,
  FieldHiddenInput,
  FieldParts,
  FieldSegment,
  Props,
  TimeGranularity,
} from '@hamur/ui-core'
import { contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { getTodayDate } from './calendar'
import { FormReset } from './form-reset'
import { Timeout } from './popups/timeout'

export type DateFieldChangeDetails = ReturnType<typeof createDateFieldChangeDetails>

export function createDateFieldChangeDetails(
  reason: FieldChangeReason | typeof REASONS.none,
  event?: Event,
) {
  return createChangeEventDetails(reason, event)
}

export interface DateFieldControllerParams {
  kind: DateFieldKind
  /** The value the application holds, in any accepted form. */
  value: string | null | undefined
  min: string | undefined
  max: string | undefined
  isDateUnavailable: ((date: DateString) => boolean) | undefined
  locale: string
  hourCycle: 12 | 24 | undefined
  granularity: TimeGranularity | undefined
  step: number | undefined
  /** A duration's top segment and its unit words. */
  largestUnit?: DurationLargestUnit | undefined
  unitDisplay?: DurationFieldUnitDisplay | undefined
  /** Makes the configuration of a kind with rules of its own; `resolveFieldConfig` by default. */
  resolveConfig?: ((params: DateFieldControllerParams) => FieldConfig) | undefined
  forceLeadingZeros: boolean | undefined
  disabled: boolean
  readOnly: boolean
  required: boolean
  /** The `invalid` prop. */
  invalid: boolean
  labels: Partial<DateFieldLabels> | undefined
  segmentRole: DateFieldSegmentRole
  autoComplete: DateFieldAutoComplete | undefined
  autoAdvance: boolean
  placeholderValue: string | undefined
  today: DateString | undefined
  timeZone: string | undefined
  rtl: boolean
  /**
   * Reports a new value (`null` for none). The adapter calls `onValueChange` with `details`,
   * stores the value unless canceled, and returns whether it did.
   */
  commit(value: string | null, details: DateFieldChangeDetails): boolean
  /** Called with the segments' numbers when they change while no complete value exists. */
  onIncompleteChange?: ((parts: FieldParts, details: DateFieldChangeDetails) => void) | undefined
}

export interface DateFieldModel {
  config: FieldConfig
  parts: FieldParts
  /** The complete valid value, `null` otherwise. */
  value: string | null
  /** Every segment is filled (the value may still be `null` when the date is not real). */
  complete: boolean
  /** Some segment is filled, but not every one. */
  incomplete: boolean
  empty: boolean
  segments: FieldSegment[]
  /** The value is outside `min` and `max`. */
  outOfRange: 'under' | 'over' | null
  unavailable: boolean
  /** The `invalid` prop, a range error or an unavailable date. */
  invalid: boolean
  valueText: string
  hidden: FieldHiddenInput
  focused: FieldEditableType | null
}

interface Typing {
  type: FieldEditableType | null
  buffer: string
  /** A full segment moved focus here, so a separator typed now is the one that ends it. */
  advanced?: boolean | undefined
}

const COMPONENT_NAMES: Record<DateFieldKind, string> = {
  date: 'DateField',
  time: 'TimeField',
  datetime: 'DateTimeField',
  month: 'MonthField',
  year: 'YearField',
  duration: 'DurationField',
}

const EXPECTED_VALUES: Record<DateFieldKind, string> = {
  date: 'an ISO 8601 date such as "2026-11-07"',
  time: 'a time such as "14:30"',
  datetime: 'a date and time such as "2026-11-07T14:30"',
  month: 'a month such as "2026-11"',
  year: 'a four-digit year such as "2026"',
  duration: 'an ISO 8601 duration of days, hours, minutes and seconds such as "PT1H30M"',
}

const INVALID_VALUE = (prop: string, kind: DateFieldKind, received: unknown) =>
  `${COMPONENT_NAMES[kind]}: \`${prop}\` must be ${EXPECTED_VALUES[kind]}, received "${String(received)}".`

const CC_EXP_WARNING = (kind: DateFieldKind) =>
  `${COMPONENT_NAMES[kind]}: \`autoComplete="cc-exp"\` names a card's expiry month and year, ` +
  'which only MonthField and YearField edit, so the segments are written with ' +
  '`autocomplete="off"`. Pass `"bday"` or `"off"`.'

const STEP_WARNING = (kind: DateFieldKind, step: number) =>
  `${COMPONENT_NAMES[kind]}: \`step\` (${step}) is not a whole number of one segment's unit within that ` +
  'segment, so the arrow keys move by 1. Pass seconds that are, such as 30, 900 or 3600.'

const CONTROLLED_WARNING = (kind: DateFieldKind) =>
  `${COMPONENT_NAMES[kind]}: \`${COMPONENT_NAMES[kind]}.Root\` was given a \`value\` without ` +
  '`onValueChange`, so every edit is undone. Pass `onValueChange` to update the value, ' +
  '`defaultValue` for an uncontrolled field, or `readOnly`.'

export function checkDateFieldControlled(options: {
  kind: DateFieldKind
  controlled: boolean
  hasValueChangeHandler: boolean
  readOnly: boolean
}) {
  if (
    process.env.NODE_ENV !== 'production' &&
    options.controlled &&
    !options.hasValueChangeHandler &&
    !options.readOnly
  ) {
    warn(CONTROLLED_WARNING(options.kind))
  }
}

/**
 * The segment, keyboard and focus logic of DateField, TimeField and their siblings that does not
 * depend on a framework. The adapter owns the value (controlled or not) and tells the controller
 * through `getParams`; the controller owns the segments' numbers (a partial value lives here), the
 * digits being typed and which segment has focus. Every segment input registers its element, and
 * the controller listens to its native events: `beforeinput` for typing (so a soft keyboard, an
 * IME and dictation all arrive the same way), `keydown` for navigation, `paste` and `cut`.
 *
 * Every state change calls `onUpdate`, the adapter's signal to render again.
 */
export class DateFieldController {
  private parts: FieldParts = emptyFieldParts()
  private typing: Typing = { type: null, buffer: '' }
  private focused: FieldEditableType | null = null
  /** The value the application last had: what a new value from outside is compared with. */
  private synced: string | null | undefined = undefined
  private lastParams: DateFieldControllerParams | null = null
  private configKey = ''
  private literalKey = ''
  private config: FieldConfig | null = null
  private reported = ''
  private version = 0
  private cache: {
    params: DateFieldControllerParams
    version: number
    model: DateFieldModel
  } | null = null
  private elements = new Map<FieldEditableType, { element: HTMLInputElement; off: () => void }>()
  private hidden: HTMLInputElement | null = null
  private initial: string | null | undefined = undefined
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private pendingFocus: FieldEditableType | null = null
  private composing = false

  /** Called after the state changed. */
  onUpdate: (() => void) | undefined

  constructor(private readonly getParams: () => DateFieldControllerParams) {}

  private getConfig(params: DateFieldControllerParams) {
    const key = [
      params.kind,
      params.locale,
      params.hourCycle,
      params.granularity,
      params.step,
      params.forceLeadingZeros,
      params.largestUnit,
    ].join('|')
    // Only a duration's limit and words depend on these: the numbers stay as they are.
    const literalKey = params.resolveConfig ? `${params.max}|${params.unitDisplay}` : ''
    if (!this.config || key !== this.configKey || literalKey !== this.literalKey) {
      this.config = params.resolveConfig
        ? params.resolveConfig(params)
        : resolveFieldConfig(params as FieldConfigInput)
      this.literalKey = literalKey
      if (this.configKey && key !== this.configKey) {
        // The cycle or the segments changed: the numbers are read again from the value.
        this.synced = undefined
      }
      this.configKey = key
    }
    return this.config
  }

  /** The resolved model of the current params and state. */
  model(): DateFieldModel {
    const params = this.getParams()
    if (this.cache && this.cache.params === params && this.cache.version === this.version) {
      return this.cache.model
    }
    const config = this.getConfig(params)
    if (this.lastParams !== params) {
      this.lastParams = params
      const external =
        params.value == null || params.value === ''
          ? null
          : normalizeFieldValue(config, params.value)
      if (process.env.NODE_ENV !== 'production') {
        this.checkParams(params, config, external)
      }
      if (this.initial === undefined) {
        this.initial = external
      }
      if (this.synced === undefined || external !== this.synced) {
        this.synced = external
        this.parts = (external && partsFromValue(config, external)) || emptyFieldParts()
        this.typing = { type: null, buffer: '' }
        this.reported = ''
      }
    }
    const value = valueFromParts(config, this.parts)
    const complete = isFieldComplete(config, this.parts)
    const started = isFieldStarted(config, this.parts)
    const outOfRange = getRangeError(config.kind, value, params.min, params.max)
    const unavailable =
      value !== null &&
      config.kind !== 'time' &&
      !!params.isDateUnavailable &&
      params.isDateUnavailable(value.slice(0, 10) as DateString)
    const model: DateFieldModel = {
      config,
      parts: this.parts,
      value,
      complete,
      incomplete: started && !complete,
      empty: !started,
      segments: getFieldSegments(config, this.parts, this.typing),
      outOfRange,
      unavailable,
      invalid: params.invalid || outOfRange !== null || unavailable,
      valueText: formatFieldValueText(config, value),
      hidden: getFieldHiddenInput({
        config,
        value,
        started: started && value === null,
        min: params.min,
        max: params.max,
        labels: params.labels,
      }),
      focused: this.focused,
    }
    this.cache = { params, version: this.version, model }
    return model
  }

  private checkParams(
    params: DateFieldControllerParams,
    config: FieldConfig,
    external: string | null,
  ) {
    if (process.env.NODE_ENV === 'production') return
    const unit = isFieldUnitKind(params.kind)
    if (
      params.value != null &&
      params.value !== '' &&
      (external === null || (unit && typeof params.value !== 'string'))
    ) {
      warn(INVALID_VALUE('value', params.kind, params.value))
    }
    if (params.autoComplete === 'cc-exp' && !unit) {
      warn(CC_EXP_WARNING(params.kind))
    }
    if (config.rules && params.step !== undefined && config.step === null) {
      warn(STEP_WARNING(params.kind, params.step))
    }
    for (const [prop, text] of [
      ['min', params.min],
      ['max', params.max],
    ] as const) {
      if (text != null && text !== '' && normalizeFieldBound(config, text, prop) === null) {
        warn(INVALID_VALUE(prop, params.kind, text))
      }
    }
    const min = params.min ? normalizeFieldBound(config, params.min, 'min') : null
    const max = params.max ? normalizeFieldBound(config, params.max, 'max') : null
    if (
      min &&
      max &&
      !isWrappingRange(config.kind, min, max) &&
      compareFieldValues(config.kind, min, max) > 0
    ) {
      warn(
        `${COMPONENT_NAMES[config.kind]}: \`min\` (${min}) is after \`max\` (${max}), so no value is valid.`,
      )
    }
  }

  private changed() {
    this.version += 1
    this.onUpdate?.()
  }

  // -------------------------------------------------------------------------------------------
  // Registration
  // -------------------------------------------------------------------------------------------

  /** Registers the input of a segment (`null` removes it) and listens to its native events. */
  registerSegment = (type: FieldEditableType, element: HTMLInputElement | null) => {
    const current = this.elements.get(type)
    if (current && current.element === element) {
      return
    }
    current?.off()
    this.elements.delete(type)
    if (!element) {
      return
    }
    const on = <E extends Event>(name: string, handler: (event: E) => void) => {
      element.addEventListener(name, handler as EventListener)
      return () => element.removeEventListener(name, handler as EventListener)
    }
    const offs = [
      on<KeyboardEvent>('keydown', (event) => this.onKeyDown(type, event)),
      on<InputEvent>('beforeinput', (event) => this.onBeforeInput(type, event)),
      on<InputEvent>('input', (event) => this.onInput(type, event)),
      on<CompositionEvent>('compositionstart', () => {
        this.composing = true
      }),
      on<CompositionEvent>('compositionend', (event) => this.onCompositionEnd(type, event)),
      on<ClipboardEvent>('paste', (event) => this.onPaste(type, event)),
      on<ClipboardEvent>('cut', (event) => this.onCut(type, event)),
      on<FocusEvent>('focus', () => this.onFocus(type, element)),
      on<FocusEvent>('blur', (event) => this.onBlur(type, event)),
      on<MouseEvent>('click', () => element.select()),
    ]
    this.elements.set(type, { element, off: () => offs.forEach((off) => off()) })
  }

  /** Registers the hidden native input, which carries the validity. */
  registerHidden = (element: HTMLInputElement | null) => {
    this.hidden = element
    const { kind } = this.getParams()
    this.formReset.sync(element && (isFieldUnitKind(kind) || kind === 'duration') ? element : null)
  }

  private handleReset(event: Event) {
    const params = this.getParams()
    const config = this.getConfig(params)
    const initial = this.initial ?? null
    this.parts = (initial && partsFromValue(config, initial)) || emptyFieldParts()
    this.typing = { type: null, buffer: '' }
    this.reported = ''
    this.version += 1
    if (initial !== this.synced) {
      this.synced = initial
      if (!params.commit(initial, createDateFieldChangeDetails(REASONS.none, event))) {
        this.synced = undefined
        this.lastParams = null
      }
    }
    this.changed()
    for (const type of this.elements.keys()) {
      this.syncElement(type)
    }
  }

  /**
   * Writes the model's value and validity into the hidden input: after a render, or before the Field
   * reads it. The Field validates the committed value, which the model's typing can be ahead of.
   */
  syncHidden(committed?: string | null) {
    if (this.hidden) {
      const model = this.model()
      const value = committed === undefined ? model.hidden.value : (committed ?? '')
      if (this.hidden.value !== value) {
        this.hidden.value = value
      }
      const fallback =
        model.config.kind === 'month' && this.hidden.type === 'text' && model.outOfRange
          ? (this.getParams().labels?.outOfRange ?? DEFAULT_FIELD_LABELS.outOfRange)
          : ''
      const labels = this.getParams().labels as
        | (Partial<DateFieldLabels> & { unavailableTime?: string })
        | undefined
      const unavailable = model.unavailable
        ? (labels?.outOfRange ?? DEFAULT_FIELD_LABELS.outOfRange)
        : labels?.unavailableTime
      this.hidden.setCustomValidity(model.hidden.message || fallback || unavailable || '')
    }
  }

  /** Call after every render: the hidden input's value and validity, and a focus move that waited. */
  flush() {
    this.syncHidden()
    const type = this.pendingFocus
    if (type) {
      this.pendingFocus = null
      this.elements.get(type)?.element.focus()
    }
  }

  dispose() {
    for (const { off } of this.elements.values()) {
      off()
    }
    this.elements.clear()
    this.hidden = null
    this.formReset.dispose()
    this.pendingFocus = null
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  /** Moves focus to a segment. */
  focusSegment(type: FieldEditableType) {
    this.elements.get(type)?.element.focus()
  }

  /** The first empty segment, else the first: where a form or a label sends focus. */
  focusFirstInvalid() {
    const { config, parts } = this.model()
    const type = config.types.find((candidate) => parts[candidate] === null) ?? config.types[0]
    if (type) {
      this.focusSegment(type)
    }
  }

  private neighbor(type: FieldEditableType, direction: -1 | 1) {
    const { types } = this.model().config
    const index = types.indexOf(type) + direction
    return types[index]
  }

  private onFocus(type: FieldEditableType, element: HTMLInputElement) {
    this.pendingFocus = null
    if (this.typing.type !== type) {
      this.typing = { type, buffer: '' }
    }
    this.focused = type
    try {
      element.select()
    } catch {
      // Some input types do not select.
    }
    this.changed()
  }

  private onBlur(type: FieldEditableType, event: FocusEvent) {
    const pending = this.typing.buffer !== ''
    this.typing = { type: null, buffer: '' }
    if (this.focused === type) {
      this.focused = null
    }
    const zeroed = !this.isSegment(event.relatedTarget) && this.model().config.rules !== undefined
    if (zeroed) {
      this.parts = fillFieldParts(this.model().config, this.parts)
      this.version += 1
    }
    if (pending) {
      // What was being typed counts now (a year of fewer than four digits is that year), and a
      // day the finished year or month cannot hold is clamped (Feb 29 with the year 202).
      this.parts = clampFieldDay(this.model().config, this.parts)
      this.version += 1
      this.emit('blur')
    }
    this.changed()
    for (const each of zeroed ? this.elements.keys() : [type]) {
      this.syncElement(each)
    }
  }

  private isSegment(target: EventTarget | null) {
    return [...this.elements.values()].some(({ element }) => element === target)
  }

  /** Puts the segment's text back into its input, whatever the browser did to it. */
  private syncElement(type: FieldEditableType) {
    const element = this.elements.get(type)?.element
    if (element) {
      const { config, parts } = this.model()
      const text = getSegmentText(
        config,
        parts,
        type,
        this.typing.type === type ? this.typing.buffer : '',
      )
      if (element.value !== text) {
        element.value = text
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Editing
  // -------------------------------------------------------------------------------------------

  private canEdit() {
    const params = this.getParams()
    return !params.disabled && !params.readOnly
  }

  /** Stores new numbers and reports them, unless a segment is still being typed. */
  private set(
    parts: FieldParts,
    type: FieldEditableType,
    buffer: string,
    reason: FieldChangeReason,
  ) {
    if (parts !== this.parts) {
      this.parts = dropHiddenParts(this.model().config, parts)
    }
    this.typing = { type, buffer }
    this.version += 1
    this.model()
    if (buffer === '') {
      this.emit(reason)
    }
    this.changed()
    this.syncElement(type)
  }

  /** Tells the application the value (or the numbers) changed since it last heard. */
  private emit(reason: FieldChangeReason, event?: Event) {
    const params = this.getParams()
    const config = this.getConfig(params)
    const value = valueFromParts(config, this.parts)
    if (value !== null) {
      this.reported = ''
      if (value !== this.synced) {
        const previous = this.synced
        this.synced = value
        if (!params.commit(value, createDateFieldChangeDetails(reason, event))) {
          this.synced = undefined
          void previous
          this.lastParams = null
        }
      }
      return
    }
    if (this.synced !== null) {
      this.synced = null
      if (!params.commit(null, createDateFieldChangeDetails('clear', event))) {
        this.synced = undefined
        this.lastParams = null
        return
      }
    }
    const key = JSON.stringify(this.parts)
    if (key !== this.reported) {
      this.reported = key
      params.onIncompleteChange?.(this.parts, createDateFieldChangeDetails(reason, event))
    }
  }

  private placeholderParts(params: DateFieldControllerParams, config: FieldConfig) {
    const needsDate = config.kind !== 'time' && config.kind !== 'duration'
    const today =
      needsDate && !(params.placeholderValue && isValidDate(params.placeholderValue.slice(0, 10)))
        ? (params.today ?? getTodayDate(params.timeZone))
        : params.today
    return getPlaceholderParts(config, params.placeholderValue, today)
  }

  private step(type: FieldEditableType, amount: number, event: Event) {
    const params = this.getParams()
    const { config, parts } = this.model()
    const next = stepSegment(config, parts, type, amount, this.placeholderParts(params, config))
    this.set(next, type, '', 'step')
    void event
  }

  /** Types text into a segment, moving on to the next ones as they fill. */
  private insertText(type: FieldEditableType, text: string, event: Event) {
    let current = type
    for (const character of Array.from(toAsciiDigits(text))) {
      const params = this.getParams()
      const { config, parts } = this.model()
      const separator = isFieldSeparator(character)
      if (separator && this.typing.type === current && this.typing.advanced) {
        continue
      }
      const buffer = this.typing.type === current ? this.typing.buffer : ''
      const edit = typeCharacter(config, parts, current, buffer, character)
      this.set(edit.parts, current, edit.buffer, 'type')
      if (!edit.advance) {
        continue
      }
      if (this.typing.buffer !== '') {
        // A separator on a half-typed segment: what is there counts.
        this.typing = { type: current, buffer: '' }
        this.emit('type', event)
        this.changed()
        this.syncElement(current)
      }
      if (!params.autoAdvance) {
        continue
      }
      const next = this.neighbor(current, 1)
      if (!next) {
        break
      }
      current = next
      this.focusSegment(next)
      this.typing = { type: next, buffer: '', advanced: !separator }
    }
  }

  private backspace(type: FieldEditableType) {
    const { config, parts } = this.model()
    if (parts[type] === null) {
      const previous = this.neighbor(type, -1)
      if (previous) {
        this.focusSegment(previous)
      }
      return
    }
    const edit = backspaceSegment(config, parts, type)
    this.set(edit.parts, type, edit.buffer, 'type')
  }

  private clearOne(type: FieldEditableType) {
    this.set(clearSegment(this.model().parts, type), type, '', 'clear')
  }

  /**
   * Sets every segment's number from outside the segments (a time picker's Column), then reports
   * the value or the partial numbers as an edit does, with `reason`.
   */
  setParts(parts: FieldParts, reason: 'item-press' | 'keyboard', event?: Event) {
    if (!this.canEdit()) {
      return
    }
    this.parts = parts
    this.typing = { type: null, buffer: '' }
    this.version += 1
    this.model()
    // Before the change goes out: a controlled value lags behind it, and a sync after would write
    // the segments of that lagging value into the inputs.
    for (const type of this.elements.keys()) {
      this.syncElement(type)
    }
    this.emit(reason as FieldChangeReason, event)
    this.changed()
  }

  /**
   * Clears the whole value, including a partial one, and moves focus to the first segment unless
   * `focus` is `false` (the range picker clears two fields and focuses only the first).
   */
  clear(event?: Event, options?: { focus?: boolean | undefined }) {
    if (!this.canEdit()) {
      return
    }
    this.parts = emptyFieldParts()
    this.typing = { type: null, buffer: '' }
    this.version += 1
    this.model()
    this.emit('clear', event)
    this.changed()
    const first = this.model().config.types[0]
    if (first && options?.focus !== false) {
      this.pendingFocus = first
    }
  }

  private onKeyDown(type: FieldEditableType, event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      this.composing
    ) {
      return
    }
    const params = this.getParams()
    if (params.disabled) {
      return
    }
    const { config } = this.model()
    const key = event.key
    const rtl = params.rtl || isLocaleRtl(params.locale)
    const previousKey = rtl ? 'ArrowRight' : 'ArrowLeft'
    const nextKey = rtl ? 'ArrowLeft' : 'ArrowRight'
    if (key === previousKey || key === nextKey) {
      event.preventDefault()
      const target = this.neighbor(type, key === nextKey ? 1 : -1)
      if (target) {
        this.focusSegment(target)
      }
      return
    }
    const editing = [
      'ArrowUp',
      'ArrowDown',
      'PageUp',
      'PageDown',
      'Home',
      'End',
      'Backspace',
      'Delete',
    ]
    if (!editing.includes(key)) {
      return
    }
    event.preventDefault()
    if (!this.canEdit()) {
      return
    }
    switch (key) {
      case 'ArrowUp':
      case 'ArrowDown':
        this.step(type, (key === 'ArrowUp' ? 1 : -1) * config.increments[type], event)
        break
      case 'PageUp':
      case 'PageDown':
        this.step(type, (key === 'PageUp' ? 1 : -1) * PAGE_AMOUNT[type], event)
        break
      case 'Home':
      case 'End':
        this.set(
          setSegmentToBound(config, this.model().parts, type, key === 'Home' ? 'min' : 'max'),
          type,
          '',
          'step',
        )
        break
      case 'Backspace':
        this.backspace(type)
        break
      default:
        this.clearOne(type)
    }
  }

  private onBeforeInput(type: FieldEditableType, event: InputEvent) {
    if (this.composing || event.inputType === 'insertCompositionText') {
      return
    }
    // Everything the browser would put into the input is ours to interpret.
    event.preventDefault()
    if (!this.canEdit()) {
      return
    }
    switch (event.inputType) {
      case 'insertText':
      case 'insertReplacementText':
        if (event.data) {
          this.insertText(type, event.data, event)
        }
        break
      case 'deleteContentBackward':
      case 'deleteWordBackward':
        this.backspace(type)
        break
      case 'deleteContentForward':
      case 'deleteByCut':
      case 'deleteWordForward':
        this.clearOne(type)
        break
      default:
        break
    }
  }

  /** The fallback for a browser that edited the input without a cancelable `beforeinput`. */
  private onInput(type: FieldEditableType, event: Event) {
    if (this.composing) {
      return
    }
    const element = event.target as HTMLInputElement
    const { config, parts } = this.model()
    const expected = getSegmentText(
      config,
      parts,
      type,
      this.typing.type === type ? this.typing.buffer : '',
    )
    const text = element.value
    if (text === expected) {
      return
    }
    element.value = expected
    if (!this.canEdit()) {
      return
    }
    const inputType = (event as InputEvent).inputType
    if (inputType?.startsWith('delete') || (!inputType && text.length < expected.length)) {
      if (text === '') {
        this.clearOne(type)
      } else {
        this.backspace(type)
      }
    } else {
      this.insertText(type, text.startsWith(expected) ? text.slice(expected.length) : text, event)
    }
  }

  private onCompositionEnd(type: FieldEditableType, event: CompositionEvent) {
    this.composing = false
    const element = this.elements.get(type)?.element
    const { config, parts } = this.model()
    if (element) {
      element.value = getSegmentText(
        config,
        parts,
        type,
        this.typing.type === type ? this.typing.buffer : '',
      )
    }
    if (event.data && this.canEdit()) {
      this.insertText(type, event.data, event)
    }
  }

  private onPaste(type: FieldEditableType, event: ClipboardEvent) {
    event.preventDefault()
    if (!this.canEdit()) {
      return
    }
    // `text/plain` is the type clipboards fill; `text` is the legacy alias some engines map.
    const text =
      event.clipboardData?.getData('text/plain') || event.clipboardData?.getData('text') || ''
    const { config } = this.model()
    const pasted = parsePastedValue(config, text)
    if (pasted) {
      this.parts = pasted
      this.typing = { type, buffer: '' }
      this.version += 1
      this.model()
      this.emit('paste', event)
      this.changed()
      this.syncElement(type)
      return
    }
    // One number is the whole value of a quantity's only segment, so it was refused, not misplaced.
    const refused = config.rules !== undefined && config.types.length === 1
    const digits = toAsciiDigits(text).trim()
    if (!refused && /^\d+$/.test(digits)) {
      this.insertText(type, digits, event)
    }
  }

  private onCut(type: FieldEditableType, event: ClipboardEvent) {
    event.preventDefault()
    const { config, parts } = this.model()
    event.clipboardData?.setData('text/plain', getSegmentText(config, parts, type))
    if (this.canEdit()) {
      this.clearOne(type)
    }
  }

  /** The hidden input's `form.reset()` partner: shows the value again. */
  resync() {
    this.synced = undefined
    this.lastParams = null
    this.changed()
  }
}

// -----------------------------------------------------------------------------------------------
// Props
// -----------------------------------------------------------------------------------------------

export interface DateFieldRootPropsOptions {
  controller: DateFieldController
  id: string | undefined
  labelledBy: string | undefined
  ariaLabel: string | undefined
  valueTextId: string | undefined
  disabled: boolean
  validateOnBlur: boolean
  value: unknown
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
  /**
   * Whether an element outside the root still counts as inside it when focus moves there (the
   * popup of a picker), so touched and validate-on-blur wait for focus to leave both.
   */
  isFocusInside?: ((element: Element | null) => boolean) | undefined
}

/** The props of the root: the group, and the Field's touched and focused plumbing. */
export function getDateFieldRootProps(options: DateFieldRootPropsOptions): Props {
  return {
    ...getFieldGroupAriaProps(options),
    onFocus() {
      options.setFieldFocused(true)
    },
    onBlur(event: any) {
      if (
        !contains(event.currentTarget, event.relatedTarget) &&
        !options.isFocusInside?.(event.relatedTarget)
      ) {
        options.setFieldTouched(true)
        options.setFieldFocused(false)
        if (options.validateOnBlur) {
          options.commitValidation(options.value)
        }
      }
    },
  }
}

/** The props of the visually hidden text that completes the group's name. */
export function getDateFieldValueTextProps(id: string | undefined): Props {
  return { id, style: visuallyHidden }
}

export interface DateFieldSegmentPropsOptions {
  controller: DateFieldController
  segment: FieldSegment
  /** The root's id: segment ids derive from it. */
  baseId: string | undefined
  labelledBy: string | undefined
  describedBy: string | undefined
  errorMessage: string | undefined
  role: DateFieldSegmentRole
  labels: Partial<DateFieldLabels> | undefined
  autoComplete: 'off' | 'bday' | undefined
  disabled: boolean
  readOnly: boolean
  required: boolean
  /** Whether the Field or the `invalid` prop says invalid (the model's range error is added). */
  invalid: boolean
}

/** The props of a segment: a real input for an editable one, a hidden `span` for a literal. */
export function getDateFieldSegmentProps(options: DateFieldSegmentPropsOptions): Props {
  const { controller, segment } = options
  if (!segment.editable) {
    return { 'aria-hidden': true, 'data-type': 'literal' }
  }
  const model = controller.model()
  const type = segment.type as FieldEditableType
  const { types } = model.config
  const invalid = options.invalid || model.invalid
  return {
    ...getFieldSegmentAriaProps({
      config: model.config,
      parts: model.parts,
      segment,
      role: options.role,
      labels: options.labels,
      id: options.baseId ? `${options.baseId}-${type}` : undefined,
      labelledBy: options.labelledBy,
      describedBy: types[0] === type || invalid ? options.describedBy : undefined,
      errorMessage: options.errorMessage,
      invalid,
      required: options.required,
      readOnly: options.readOnly,
      disabled: options.disabled,
      isFirst: types[0] === type,
      isLast: types[types.length - 1] === type,
      autoComplete: options.autoComplete,
    }),
    'data-type': type,
    'data-placeholder': segment.value === null ? '' : undefined,
    'data-focused': model.focused === type ? '' : undefined,
    'data-invalid': invalid ? '' : undefined,
    'data-disabled': options.disabled ? '' : undefined,
    'data-readonly': options.readOnly ? '' : undefined,
  }
}

/** The props of the Clear button: out of the tab order, since Backspace clears per segment. */
export function getDateFieldClearProps(options: {
  controller: DateFieldController
  label: string
  disabled: boolean
  readOnly: boolean
}): Props {
  return {
    type: 'button',
    tabIndex: -1,
    'aria-label': options.label,
    disabled: options.disabled || undefined,
    onClick(event: any) {
      if (!options.readOnly) {
        options.controller.clear(event.nativeEvent ?? event)
      }
    },
  }
}

/** The props of the `Input` part: focus-within and validity for styling. */
export function getDateFieldInputDataProps(model: DateFieldModel): Props {
  return {
    'data-focused': model.focused ? '' : undefined,
    'data-invalid': model.invalid ? '' : undefined,
  }
}

const NAME_WARNING =
  'A date field has no accessible name. Add `aria-label` or `aria-labelledby` to the root, ' +
  'or render it inside <Field.Root> with a <Field.Label>, so screen readers can announce it.'

/** The development warning for a field without an accessible name. */
export class DateFieldNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the field (label id, legend id, aria-*). */
  check(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () => warn(NAME_WARNING))
  }

  dispose() {
    this.timeout.clear()
  }
}

/** Whether the locale reads right to left (the arrow keys swap). */
export function isDateFieldRtl(locale: string, direction: string | undefined) {
  return direction ? direction === 'rtl' : isLocaleRtl(locale)
}
