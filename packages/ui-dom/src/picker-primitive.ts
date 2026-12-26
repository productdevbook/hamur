import {
  DEFAULT_FIELD_LABELS,
  REASONS,
  applyDateRangeInput,
  createChangeEventDetails,
  getDatePickerCalendarProps,
  getDatePickerFieldToday,
  getDatePickerFieldValue,
  getDatePickerFollowPage,
  getDatePickerInitialPage,
  getDatePickerLabels,
  getDatePickerOpenPage,
  getDatePickerPopupLabel,
  getDatePickerViewReset,
  getDateRangeInputs,
  isDatePickerFilled,
  isDatePickerOpenKey,
  isDatePickerValueEqual,
  resolveDatePickerPick,
  resolveDatePickerPreset,
  resolveDatePickerValueProp,
  resolveDateRangeInputs,
  styleToString,
  syncDateRangeInputs,
} from '@hamur/ui-core'
import type {
  CalendarLabels,
  CalendarUnit,
  CalendarView,
  DateFieldLabels,
  DatePickerKind,
  DatePickerLabels,
  DatePickerPage,
  DatePickerPresetValue,
  DatePickerRange,
  DatePickerValue,
  DateRangeInputs,
  DateString,
  FieldParts,
  MonthString,
  YearString,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
  slot,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, FieldState } from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { getTodayDate } from './calendar'
import {
  DEFAULT_DATE_PICKER_ORIGIN,
  checkDatePickerValueProps,
  getDatePickerFinalFocus,
  getDatePickerInitialFocus,
  getDatePickerOrigin,
  getDatePickerTriggerProps,
  getDatePickerPopupProps,
} from './datePicker'
import type { DatePickerOrigin } from './datePicker'
import type { DateFieldController } from './dateField'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The picker layer DatePicker, DateRangePicker, MonthPicker, MonthRangePicker, YearPicker and
 * YearRangePicker share (01 · The primitive), made per kind by `definePicker`: the value, the
 * page and the view the popup calendar shows, a range's two typed inputs, the open requests the
 * keyboard makes, and the parts that are the picker's own (a Preset; a range's Control, Separator,
 * Clear and the validity input after the Control). It composes the other primitives rather than
 * repeating them: the Control (a single picker's) and a range's Inputs are segment-field Roots
 * (`date-field`, `month-field`, `year-field`) with `getPickerFieldProps`, the Calendar is a
 * calendar Root (`calendar-primitive`) with `getPickerCalendarProps`, and the Trigger, Portal,
 * Positioner, Popup and Close are the Popover's, with `getPickerTriggerProps` and
 * `getPickerPopupProps`. The renderer keeps the Popover's root around the picker's and hands the
 * picker its open state (`open`) and the store (`popover`).
 */

/** What the picker needs of the Popover around it: its popup, its open setter, its inside set. */
export interface PickerPopover {
  getPopup(): Element | null
  setOpen(open: boolean, details: object): void
  readonly inside?: Set<Element> | undefined
}

/** The store of the Popover around a picker, as every renderer's Popover root holds it. */
export interface PickerPopoverStore {
  readonly context: {
    readonly popupRef: { readonly current: Element | null }
    readonly insideElements: Set<Element>
  }
  readonly setOpen: (open: boolean, details: never) => void
}

const pickerPopovers = /* @__PURE__ */ new WeakMap<PickerPopoverStore, PickerPopover>()

/** The `popover` option of a picker's Root (the six and WeekPicker's): one per Popover store. */
export function pickerPopoverOf(store: PickerPopoverStore): PickerPopover {
  let popover = pickerPopovers.get(store)
  if (!popover) {
    popover = {
      getPopup: () => store.context.popupRef.current,
      setOpen: (open, details) => store.setOpen(open, details as never),
      inside: store.context.insideElements,
    }
    pickerPopovers.set(store, popover)
  }
  return popover
}

/** The unit of a picker: a calendar's, or `time` (TimePicker and TimeRangePicker). */
export type PickerUnit = CalendarUnit | 'time'

/**
 * What a time picker adds to the picker layer. It is the box's `time`, which only the time
 * pickers set, so the date pickers' bundles carry none of it.
 */
export interface PickerTimeUnit {
  readValue(kind: DatePickerKind, value: unknown): DatePickerValue
  syncInputs(
    inputs: DateRangeInputs,
    value: DatePickerRange | null,
    overnight: boolean,
  ): DateRangeInputs
  labels(labels: PickerOptions['labels']): DatePickerLabels
  rangeError(inputs: DateRangeInputs, overnight: boolean): 'end-before-start' | null
  now(): string
  fieldProps(
    instance: AnyInstance,
    type: 'start' | 'end' | undefined,
    state: PickerState,
    options: PickerOptions,
  ): Record<string, unknown>
  triggerProps(
    state: PickerState,
    options: PickerOptions,
    model: PickerModel,
    disabled: boolean | undefined,
  ): Record<string, unknown>
  preset(value: unknown, now: string | null): DatePickerValue
  isEqual(kind: DatePickerKind, a: DatePickerValue, b: DatePickerValue): boolean
  initialFocus(popup: Element | null): HTMLElement | null
}

/** What an instance keeps across a rebuilt api. */
export interface PickerBox {
  readonly unit: PickerUnit
  readonly kind: DatePickerKind
  /** The public name the development warnings use. */
  readonly name: string
  /** A time picker's unit; `undefined` in a date picker. */
  readonly time?: PickerTimeUnit | undefined
  initial?: { value: DatePickerValue; page: DatePickerPage } | undefined
  today?: { zone: string | undefined; date: DateString } | undefined
  origin: DatePickerOrigin
  trigger: HTMLElement | null
  /** The inputs and the value the last range change in this task left, before a render. */
  pending?: { inputs: DateRangeInputs; value: DatePickerValue } | undefined
  controllers: { start?: DateFieldController | undefined; end?: DateFieldController | undefined }
  validity?: HTMLInputElement | null | undefined
  error?: string | null | undefined
  memo: Map<string, { key: unknown[]; value: unknown }>
}

/** The state as the attributes read it. */
export interface PickerState {
  readonly value: unknown
  readonly view: CalendarView | undefined
  readonly pageMonth: MonthString | undefined
  readonly pageYear: YearString | undefined
  /** A range's typed inputs, `undefined` until one is typed. */
  readonly inputs: DateRangeInputs | undefined
  /** The Control's element: the Positioner's anchor. */
  readonly control: HTMLElement | null
  /** The id that names a range's Control: its Field label's, else its Fieldset legend's. */
  readonly labelledBy: string | undefined
  readonly hydrated: boolean
  readonly box: PickerBox
  readonly field: FieldState
}

/** The resolved options. */
export interface PickerOptions {
  readonly value?: unknown
  readonly defaultValue?: unknown
  readonly onValueChange?: ((value: any, details: any) => void) | undefined
  readonly view?: CalendarView | undefined
  readonly defaultView?: CalendarView | undefined
  readonly open: boolean
  readonly popover?: PickerPopover | undefined
  readonly inputRef?: unknown
  readonly closeOnSelect: boolean
  readonly min?: string | undefined
  readonly max?: string | undefined
  readonly isDateUnavailable?: ((value: any, anchor: any) => boolean) | undefined
  readonly isDateDisabled?: ((value: any) => boolean) | undefined
  readonly isMonthUnavailable?: ((value: any, anchor: any) => boolean) | undefined
  readonly isMonthDisabled?: ((value: any) => boolean) | undefined
  readonly isYearUnavailable?: ((value: any, anchor: any) => boolean) | undefined
  readonly isYearDisabled?: ((value: any) => boolean) | undefined
  readonly locale: string
  readonly firstDayOfWeek?: number | undefined
  readonly visibleMonth?: string | null | undefined
  readonly onVisibleMonthChange?: ((month: MonthString, details: any) => void) | undefined
  readonly visibleMonths: number
  readonly pageBehavior: 'visible' | 'single'
  readonly fixedWeeks: boolean
  readonly today?: string | undefined
  readonly timeZone?: string | undefined
  readonly labels?: Partial<DatePickerLabels & DateFieldLabels & CalendarLabels> | undefined
  readonly forceLeadingZeros?: boolean | undefined
  readonly placeholderValue?: string | undefined
  readonly autoAdvance: boolean
  readonly segmentRole: 'spinbutton' | 'textbox'
  readonly autoComplete?: string | undefined
  readonly onIncompleteChange?: ((parts: FieldParts, details: any) => void) | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly invalid: boolean
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly views?: readonly CalendarView[] | undefined
  readonly columns?: number | undefined
  readonly yearsPerPage?: number | undefined
  readonly visibleYear?: string | null | undefined
  readonly defaultVisibleYear?: string | undefined
  readonly onVisibleYearChange?: ((year: YearString, details: any) => void) | undefined
  readonly visibleYears?: number | undefined
  readonly now?: string | undefined
  readonly hourCycle?: 12 | 24 | undefined
  readonly granularity?: 'hour' | 'minute' | 'second' | undefined
  readonly step?: number | undefined
  readonly isTimeUnavailable?: ((time: string) => boolean) | undefined
  readonly overnight?: boolean | undefined
}

/** The api of an instance. */
export interface PickerApi {
  /** Sets the picker's value (a typed field's, a range input's commit); `false` when canceled. */
  setValue(value: DatePickerValue, details: any): boolean
  /** A value chosen in the popup (a Calendar's, a Preset's): set, then closed as `closeOnSelect` says. */
  pick(value: DatePickerValue, details: any): void
  /** What a range's `type` input typed: the inputs, and the value once both form a range. */
  setInput(type: 'start' | 'end', value: string | null, details: any): void
  /** The page follows the segments typed so far; a time picker's columns show them. */
  followParts(parts: FieldParts, event: Event | undefined, type?: 'start' | 'end' | undefined): void
  setVisibleMonth(month: MonthString, details: any): boolean
  setVisibleYear(year: YearString, details: any): boolean
  setView(view: CalendarView, details: any): boolean
  /** The Control's element: inside the Popover (a press on it is no outside press), its anchor. */
  setControl(element: HTMLElement | null): void
  setTrigger(element: HTMLElement | null): void
  /** A range input's controller, which Clear clears; returns its release. */
  registerInput(type: 'start' | 'end', controller: DateFieldController): () => void
  /**
   * An open request around the author's handler: `false` when it is canceled (a disabled or
   * read-only picker opens no popup, `notify` is not called).
   */
  openChange(
    open: boolean,
    details: { reason: string; event?: Event; cancel(): void },
    notify?: ((open: boolean, details: any) => void) | undefined,
  ): boolean
  /** The popup finished closing (the view returns to its default), then `notify`. */
  openChangeComplete(open: boolean, notify?: ((open: boolean) => void) | undefined): void
  /** The Control's keys: Alt+Down on a segment opens the popup, or moves focus into it. */
  controlKeyDown(event: KeyboardEvent): void
  /** The Popup's keys: Alt+Up closes it. */
  popupKeyDown(event: KeyboardEvent): void
  /** Whether an element is inside the popup (the field does not lose focus to it). */
  isFocusInside(element: Element | null): boolean
  setLabelledBy(id: string | undefined): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const flag = (value: unknown) => (value ? '' : undefined)

const viewOf = (instance: AnyInstance) =>
  [instance.state as unknown as PickerState, instance.options as unknown as PickerOptions] as const

const apiOf = (instance: AnyInstance) => instance.api as unknown as PickerApi

/** The value of `make()` while `key` holds, per name: the same object for the same inputs. */
export function remember<T>(box: PickerBox, name: string, key: unknown[], make: () => T): T {
  const last = box.memo.get(name)
  if (last && last.key.length === key.length && last.key.every((v, i) => Object.is(v, key[i]))) {
    return last.value as T
  }
  const value = make()
  box.memo.set(name, { key, value })
  return value
}

/** Whether the picker ignores interaction: its own `disabled` or its Field's. */
export const isPickerDisabled = (state: unknown, options: unknown) =>
  Boolean((state as PickerState).field.disabled || (options as PickerOptions).disabled)

/** The value in the picker's form (a month or year picker reads its unit), `null` for none. */
export function pickerValueOf(state: unknown, _options: unknown): DatePickerValue {
  const { box, value } = state as PickerState
  return remember(box, 'value', [value], () =>
    box.time
      ? box.time.readValue(box.kind, value)
      : (resolveDatePickerValueProp(box.kind, box.unit as CalendarUnit, value).value ?? null),
  )
}

/** The value and the page the picker started with, read once from its first options. */
function initialOf(state: PickerState, options: PickerOptions) {
  const { box } = state
  if (!box.initial) {
    const value =
      resolveDatePickerValueProp(
        box.kind,
        box.unit as CalendarUnit,
        options.value ?? options.defaultValue,
      ).value ?? null
    box.initial = {
      value,
      page: getDatePickerInitialPage({
        unit: box.unit as CalendarUnit,
        value,
        today: options.today,
        defaultVisibleYear: options.defaultVisibleYear,
        min: options.min,
        max: options.max,
        yearsPerPage: options.yearsPerPage,
      }),
    }
  }
  return box.initial
}

const normalizeMonth = (month: string | null) => (month ? (month.slice(0, 7) as MonthString) : null)

function visibleMonthOf(state: PickerState, options: PickerOptions): MonthString | null {
  if (options.visibleMonth !== undefined) return normalizeMonth(options.visibleMonth)
  return state.pageMonth !== undefined
    ? state.pageMonth
    : initialOf(state, options).page.visibleMonth
}

function visibleYearOf(state: PickerState, options: PickerOptions): YearString | null {
  if (options.visibleYear !== undefined) return options.visibleYear as YearString | null
  return state.pageYear !== undefined ? state.pageYear : initialOf(state, options).page.visibleYear
}

/** Today: the `today` option, else the clock's date once the client renders. A time picker's now. */
export function todayOf(state: PickerState, options: PickerOptions) {
  const { time } = state.box
  if (time) {
    if (options.now != null) return options.now
    if (!state.hydrated) return null
    state.box.today ??= { zone: undefined, date: time.now() as DateString }
    return state.box.today.date as string
  }
  if (options.today != null) return options.today
  if (!state.hydrated) return null
  const { box } = state
  if (!box.today || box.today.zone !== options.timeZone) {
    box.today = { zone: options.timeZone, date: getTodayDate(options.timeZone) }
  }
  return box.today.date
}

const viewShown = (state: PickerState, options: PickerOptions): CalendarView =>
  state.view ?? options.defaultView ?? (state.box.unit as CalendarUnit)

/** A range's typed inputs, kept in step with its value. */
export function inputsOf(state: PickerState, options: PickerOptions): DateRangeInputs {
  const { box } = state
  const value = pickerValueOf(state, options) as DatePickerRange | null
  const { time } = box
  if (time) {
    const overnight = Boolean(options.overnight)
    return remember(box, 'inputs', [state.inputs, value, overnight], () =>
      state.inputs === undefined
        ? getDateRangeInputs(value)
        : time.syncInputs(state.inputs, value, overnight),
    )
  }
  return remember(box, 'inputs', [state.inputs, value], () =>
    state.inputs === undefined
      ? getDateRangeInputs(value)
      : syncDateRangeInputs(state.inputs, value),
  )
}

/** The unit's unavailable and disabled predicates, which the field and the calendar take. */
function predicatesOf(unit: PickerUnit, options: PickerOptions) {
  if (unit === 'month') return [options.isMonthUnavailable, options.isMonthDisabled] as const
  if (unit === 'year') return [options.isYearUnavailable, options.isYearDisabled] as const
  return [options.isDateUnavailable, options.isDateDisabled] as const
}

const pageOptionsOf = (state: PickerState, options: PickerOptions) => ({
  unit: state.box.unit as CalendarUnit,
  visibleMonth: visibleMonthOf(state, options),
  visibleYear: visibleYearOf(state, options),
  min: options.min,
  max: options.max,
  yearsPerPage: options.yearsPerPage,
})

/** What the parts read of the picker. */
export interface PickerModel {
  readonly kind: DatePickerKind
  readonly unit: PickerUnit
  readonly value: DatePickerValue
  readonly open: boolean
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly today: string | null
  readonly labels: DatePickerLabels
  /** A range's typed inputs, else none. */
  readonly inputs: DateRangeInputs | null
  /** A range whose end was typed before its start. */
  readonly error: 'end-before-start' | null
}

/** The picker's model, the same object while what it reads holds. */
export function pickerModel(state: unknown, options: unknown): PickerModel {
  const view = state as PickerState
  const opts = options as PickerOptions
  const { box } = view
  const value = pickerValueOf(view, opts)
  const inputs = box.kind === 'range' ? inputsOf(view, opts) : null
  const disabled = isPickerDisabled(view, opts)
  const today = todayOf(view, opts)
  const overnight = Boolean(opts.overnight)
  return remember(
    box,
    'model',
    [value, inputs, opts.open, disabled, opts.readOnly, today, opts.labels, overnight],
    () => ({
      kind: box.kind,
      unit: box.unit,
      value,
      open: opts.open,
      disabled,
      readOnly: opts.readOnly,
      today,
      labels: box.time
        ? box.time.labels(opts.labels)
        : getDatePickerLabels(opts.labels, box.unit as CalendarUnit),
      inputs,
      error: !inputs
        ? null
        : box.time
          ? box.time.rangeError(inputs, overnight)
          : resolveDateRangeInputs(inputs).error,
    }),
  )
}

/** The Positioner's default anchor: the Control. */
export const getPickerAnchor = (state: unknown) => (state as PickerState).control

/** The kind of segment field the Control and a range's Inputs are. */
export const getPickerFieldKind = (instance: AnyInstance) => {
  const { unit } = viewOf(instance)[0].box
  return unit === 'day' ? 'date' : unit
}

/**
 * The options of the segment field that is a single picker's Control (no `type`) or a range's
 * `type` Input: the value (the range's typed input), the limits, the locale and the texts, the
 * Field's state, and the handlers that write the picker. The same object while they hold; a
 * renderer's selector passes the state and options it reads as `view`, so it is notified.
 */
export function getPickerFieldProps(
  instance: AnyInstance,
  type?: 'start' | 'end' | undefined,
  view: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const state = view[0] as PickerState
  const options = view[1] as PickerOptions
  const { box } = state
  if (box.time) return box.time.fieldProps(instance, type, state, options)
  const model = pickerModel(state, options)
  const [unavailable] = predicatesOf(box.unit, options)
  const fieldToday = getDatePickerFieldToday(box.unit as CalendarUnit, model.today)
  const name = type ? (state.field.name ?? options.name) : options.name
  const invalid = type
    ? options.invalid || state.field.valid === false || (type === 'end' && model.error !== null)
    : options.invalid
  const value = type ? model.inputs![type] : model.value
  return remember(
    box,
    `field ${type ?? ''}`,
    [
      value,
      model.open,
      model.disabled,
      model.labels,
      invalid,
      name,
      fieldToday,
      unavailable,
      options.min,
      options.max,
      options.locale,
      options.forceLeadingZeros,
      options.placeholderValue,
      options.timeZone,
      options.autoAdvance,
      options.autoComplete,
      options.segmentRole,
      options.labels,
      options.readOnly,
      options.required,
      options.form,
      options.inputRef,
    ],
    () => {
      const api = apiOf(instance)
      const props: Record<string, unknown> = {
        kind: getPickerFieldKind(instance),
        value,
        onValueChange: type
          ? (next: string | null, details: unknown) => api.setInput(type, next, details)
          : (next: DatePickerValue, details: unknown) => api.setValue(next, details),
        onIncompleteChange: (parts: FieldParts, details: { event: Event }) => {
          api.followParts(parts, details.event)
          viewOf(instance)[1].onIncompleteChange?.(parts, details)
        },
        min: options.min,
        max: options.max,
        isDateUnavailable: unavailable
          ? (date: string) => predicatesOf(box.unit, viewOf(instance)[1])[0]?.(date, null)
          : undefined,
        locale: options.locale,
        forceLeadingZeros: options.forceLeadingZeros,
        placeholderValue: options.placeholderValue,
        today: fieldToday,
        timeZone: options.timeZone,
        autoAdvance: options.autoAdvance,
        segmentRole: options.segmentRole,
        labels: options.labels,
        disabled: model.disabled,
        readOnly: options.readOnly,
        required: options.required,
        invalid,
        name: type ? (name ? `${name}-${type}` : undefined) : name,
        form: options.form,
        inputRef: type === 'end' ? undefined : options.inputRef,
        isFocusInside: (element: Element | null) => api.isFocusInside(element),
      }
      if (type) {
        props['aria-label'] = type === 'start' ? model.labels.startInput : model.labels.endInput
        props['data-type'] = type
      } else {
        props['data-popup-open'] = flag(model.open)
        props.autoComplete = options.autoComplete
      }
      return props
    },
  )
}

/**
 * The options of the calendar Root that is the Calendar: the picker's value (a pick sets it and
 * closes the popup), its page and view, limits and texts; named "Choose date" unless `named`.
 * A renderer's selector passes the state and options it reads as `read`.
 */
export function getPickerCalendarProps(
  instance: AnyInstance,
  named: boolean,
  read: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const state = read[0] as PickerState
  const options = read[1] as PickerOptions
  const { box } = state
  const model = pickerModel(state, options)
  const [unavailable, disabled] = predicatesOf(box.unit, options)
  const visibleMonth = visibleMonthOf(state, options)
  const visibleYear = visibleYearOf(state, options)
  const view = viewShown(state, options)
  return remember(
    box,
    'calendar',
    [
      named,
      model,
      visibleMonth,
      visibleYear,
      view,
      unavailable,
      disabled,
      options.min,
      options.max,
      options.locale,
      options.pageBehavior,
      options.firstDayOfWeek,
      options.visibleMonths,
      options.fixedWeeks,
      options.visibleYears,
      options.views,
      options.columns,
      options.yearsPerPage,
      options.timeZone,
      options.labels,
    ],
    () => {
      const api = apiOf(instance)
      return {
        'aria-label': named ? undefined : getDatePickerPopupLabel(box.kind, model.labels),
        mode: box.kind === 'range' ? 'range' : 'single',
        value: model.value,
        onValueChange: (value: DatePickerValue, details: unknown) => api.pick(value, details),
        min: options.min,
        max: options.max,
        locale: options.locale,
        pageBehavior: options.pageBehavior,
        ...(box.unit === 'day' ? {} : { unit: box.unit as CalendarUnit, componentName: box.name }),
        ...getDatePickerCalendarProps({
          unit: box.unit as CalendarUnit,
          isDateUnavailable: unavailable,
          isDateDisabled: disabled,
          firstDayOfWeek: options.firstDayOfWeek,
          visibleMonth,
          setVisibleMonth: (month: MonthString, details: unknown) =>
            api.setVisibleMonth(month, details),
          visibleMonths: options.visibleMonths,
          fixedWeeks: options.fixedWeeks,
          visibleYear,
          setVisibleYear: (year: YearString, details: unknown) => api.setVisibleYear(year, details),
          visibleYears: options.visibleYears,
          view,
          setView: (next: CalendarView, details: unknown) => api.setView(next, details),
          views: options.views,
          columns: options.columns,
          yearsPerPage: options.yearsPerPage,
        }),
        today: model.today ?? undefined,
        timeZone: options.timeZone,
        labels: options.labels,
        disabled: model.disabled,
        readOnly: options.readOnly,
      }
    },
  )
}

/**
 * The props the Trigger (a Popover Trigger) takes from the picker: its name with the value,
 * `aria-disabled` while read only, and disabled with the picker or its own `disabled`.
 */
export function getPickerTriggerProps(instance: AnyInstance, disabled: boolean | undefined) {
  const [state, options] = viewOf(instance)
  const model = pickerModel(state, options)
  if (state.box.time) return state.box.time.triggerProps(state, options, model, disabled) as never
  return remember(state.box, 'trigger', [model, options.locale, disabled], () => ({
    ...getDatePickerTriggerProps({
      kind: model.kind,
      labels: model.labels,
      locale: options.locale,
      value: model.value,
      readOnly: model.readOnly,
      unit: model.unit as CalendarUnit,
    }),
    disabled: model.disabled || disabled,
  }))
}

/**
 * The props the Popup (a Popover Popup) takes from the picker: a dialog named "Choose date"
 * unless the author names it, focus on the calendar's tab stop as it opens, and back on the
 * segment or the Trigger it opened from as it closes, unless the author's `initialFocus` and
 * `finalFocus` say otherwise.
 */
export function getPickerPopupProps(
  instance: AnyInstance,
  props: {
    'aria-label'?: string | undefined
    'aria-labelledby'?: string | undefined
    initialFocus?: unknown
    finalFocus?: unknown
  },
): { 'aria-label'?: string | undefined; initialFocus: unknown; finalFocus: unknown } {
  const [state, options] = viewOf(instance)
  const { box } = state
  const model = pickerModel(state, options)
  return remember(
    box,
    'popup',
    [model, props['aria-label'], props['aria-labelledby'], props.initialFocus, props.finalFocus],
    () => ({
      'aria-label': getDatePickerPopupProps({
        kind: model.kind,
        labels: model.labels,
        labelledBy: props['aria-labelledby'],
        ariaLabel: props['aria-label'],
      })['aria-label'] as string | undefined,
      initialFocus:
        props.initialFocus === undefined
          ? () => {
              const popup = viewOf(instance)[1].popover?.getPopup() ?? null
              return (
                (box.time ? box.time.initialFocus(popup) : getDatePickerInitialFocus(popup)) ?? true
              )
            }
          : props.initialFocus,
      finalFocus:
        props.finalFocus === undefined
          ? () => getDatePickerFinalFocus(box.origin, box.trigger) ?? true
          : props.finalFocus,
    }),
  )
}

/** A Preset's resolved value: its date, `today` in the picker's unit, `null` when it has none. */
const presetOf = (state: PickerState, options: PickerOptions, props: { value?: unknown }) =>
  state.box.time
    ? state.box.time.preset(props.value, todayOf(state, options))
    : resolveDatePickerPreset(
        props.value as DatePickerPresetValue,
        todayOf(state, options),
        state.box.unit as CalendarUnit,
      )

export const isPresetDisabled = (state: PickerState, options: PickerOptions, props: PresetProps) =>
  Boolean(
    props.disabled ||
    isPickerDisabled(state, options) ||
    options.readOnly ||
    presetOf(state, options, props) == null,
  )

const isPresetSelected = (state: PickerState, options: PickerOptions, props: PresetProps) => {
  const resolved = presetOf(state, options, props)
  const equal = state.box.time ? state.box.time.isEqual : isDatePickerValueEqual
  return resolved != null && equal(state.box.kind, pickerValueOf(state, options), resolved)
}

export interface PresetProps {
  value?: unknown
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
}

/** A range whose value is set: what the Control shows filled and the validity input submits. */
const rangeFilled = (state: PickerState, options: PickerOptions) =>
  isDatePickerFilled('range', pickerValueOf(state, options))

/** Whether a range's Control is invalid: its own `invalid`, its Field's, or an end before its start. */
const rangeValid = (state: PickerState, options: PickerOptions) =>
  options.invalid || pickerModel(state, options).error ? false : state.field.valid

const rangeIncomplete = (state: PickerState, options: PickerOptions) => {
  const inputs = inputsOf(state, options)
  return !rangeFilled(state, options) && (inputs.start !== null || inputs.end !== null)
}

interface ControlProps {
  id?: string | undefined
  'aria-label'?: string | undefined
}

/** A range's Control's id: the author's, else the picker's. */
const controlIdOf = (state: PickerState, props: ControlProps) => props.id ?? state.field.id

const namedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInput as Record<string, unknown>,
)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

/** A range's Field side: the Control is the Field's control, registered with `start/end`. */
function fieldKind(instance: AnyInstance): GroupFieldKind {
  const value = () => pickerValueOf(...viewOf(instance))
  return {
    value,
    registration: (_, __, disabled) => ({ enabled: !disabled, name: viewOf(instance)[1].name }),
    formValue: () => getDatePickerFieldValue('range', value()),
    filled: () => isDatePickerFilled('range', value()),
    dirty: (_, initial) =>
      !isDatePickerValueEqual('range', value(), (initial ?? null) as DatePickerValue),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? viewOf(instance)[1].name,
    control: () => viewOf(instance)[0].control,
  }
}

/**
 * A picker's side of its Field (`GroupFieldLink`). `write` (every kind) gives the picker its
 * Field's state, so a disabled Field disables the Trigger, the Presets and the Calendar; `sync`
 * (a range only: a single picker's Control is a segment field, which is its Field's control)
 * registers the Control under its id with the form value `start/end`, sets dirty and filled, and
 * validates on change.
 */
export class PickerFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, fieldKind(instance))
  }

  override write(input: GroupFieldInput) {
    super.write(input)
    apiOf(this.instance).setLabelledBy(input.labelable.labelId ?? input.legendId)
  }

  override sync(input: GroupFieldInput) {
    if (viewOf(this.instance)[0].box.kind === 'range') super.sync(input)
  }
}

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const pickerTags = {
  preset: 'button',
} as const

/** The tags of a range picker's own parts. */
export const rangePickerTags = {
  control: 'div',
  hiddenInput: 'input',
  separator: 'span',
  clear: 'button',
  preset: 'button',
} as const

/** Sets the custom validity of a range's validity input, and validates when it changes. */
export function syncValidity(instance: AnyInstance, state: PickerState, options: PickerOptions) {
  const { box } = state
  const model = pickerModel(state, options)
  box.validity?.setCustomValidity(model.error ? model.labels.endBeforeStart : '')
  if (box.error !== undefined && box.error !== model.error) {
    const field = apiOf(instance).fieldScope() as FieldLike | undefined
    void field?.validation.commit(pickerValueOf(state, options))
  }
  box.error = model.error
}

/** The context of a picker's api, as `definePrimitive` hands it. */
export interface PickerApiContext {
  readonly instance: AnyInstance
  readonly state: unknown
  set(key: never, value: never): void
}

/**
 * The api every picker has the same: the Control and the Trigger it is handed, a range's inputs,
 * Alt+Down on a segment, Alt+Up in the popup, and whether focus is inside the popup.
 * `initialFocus` finds the element the popup focuses (a calendar's tab stop, a list's option).
 */
export function pickerCommonApi(
  context: PickerApiContext,
  initialFocus: (popup: Element | null) => HTMLElement | null,
): Pick<
  PickerApi,
  | 'setControl'
  | 'setTrigger'
  | 'registerInput'
  | 'controlKeyDown'
  | 'popupKeyDown'
  | 'isFocusInside'
  | 'setLabelledBy'
> {
  const { instance } = context
  const box = (context.state as PickerState).box
  const view = () => viewOf(instance)
  const popup = () => view()[1].popover?.getPopup() ?? null
  const setOpen = (open: boolean, details: object) => view()[1].popover?.setOpen(open, details)
  return {
    setControl(element) {
      const [state, options] = view()
      if (state.control === element) return
      const inside = options.popover?.inside
      if (state.control) inside?.delete(state.control)
      if (element) inside?.add(element)
      context.set('control' as never, element as never)
    },
    setTrigger(element) {
      box.trigger = element
    },
    registerInput(type, controller) {
      box.controllers[type] = controller
      return () => {
        if (box.controllers[type] === controller) box.controllers[type] = undefined
      }
    },
    controlKeyDown(event) {
      if (event.defaultPrevented || !isDatePickerOpenKey(event)) return
      const [state, options] = view()
      const origin = getDatePickerOrigin(event.target, box.trigger)
      if (origin.from !== 'segment' || options.readOnly || isPickerDisabled(state, options)) {
        return
      }
      event.preventDefault()
      if (options.open) {
        initialFocus(popup())?.focus()
        return
      }
      box.origin = origin
      setOpen(true, createChangeEventDetails(REASONS.keyboard, event))
    },
    popupKeyDown(event) {
      if (!event.defaultPrevented && event.key === 'ArrowUp' && event.altKey) {
        event.preventDefault()
        setOpen(false, createChangeEventDetails(REASONS.keyboard, event))
      }
    },
    isFocusInside(element) {
      const container = popup()
      return !!element && !!container && contains(container, element)
    },
    setLabelledBy(id) {
      if (view()[0].labelledBy !== id) context.set('labelledBy' as never, id as never)
    },
  }
}

/**
 * The slots every picker has: a Preset, a range's Control, validity input, Separator and Clear,
 * and the references `fieldControl` names.
 */
export function pickerSlots() {
  return {
    preset: slot({
      props: {
        value: /* @__PURE__ */ opt.value<unknown>({
          required: true,
          doc: 'The value the preset chooses: a value, or a function of today that returns one.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the preset ignores presses.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
      },
      attrs: {
        'data-selected': (state, options, props) =>
          flag(
            isPresetSelected(state as PickerState, options as PickerOptions, props as PresetProps),
          ),
        'data-disabled': (state, options, props) =>
          flag(
            isPresetDisabled(state as PickerState, options as PickerOptions, props as PresetProps),
          ),
      },
      press(part, event) {
        const state = part.state as PickerState
        const options = part.options as PickerOptions
        const props = part.props as PresetProps
        if (isPresetDisabled(state, options, props)) return
        const resolved = presetOf(state, options, props)
        if (resolved != null) {
          ;(part.api as PickerApi).pick(
            resolved,
            createChangeEventDetails(REASONS.itemPress, event),
          )
        }
      },
      state: (state, options, props) => ({
        selected: isPresetSelected(
          state as PickerState,
          options as PickerOptions,
          props as PresetProps,
        ),
        disabled: isPresetDisabled(
          state as PickerState,
          options as PickerOptions,
          props as PresetProps,
        ),
      }),
    }),
    control: slot({
      props: {
        /** The author's `id`, which a Control named by its `aria-label` names itself by. */
        id: /* @__PURE__ */ opt.string({ internal: true }),
        /** The author's `aria-label`: a Control named by it names itself by its id. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (state, _, props) =>
          controlIdOf(state as unknown as PickerState, props as ControlProps),
        role: 'group',
        'aria-label': (_, __, props) => (props as { 'aria-label'?: string })['aria-label'],
        'aria-labelledby': (state, _, props) => {
          const view = state as unknown as PickerState
          return (
            view.labelledBy ??
            ((props as ControlProps)['aria-label']
              ? controlIdOf(view, props as ControlProps)
              : undefined)
          )
        },
        'aria-disabled': (state, options) =>
          isPickerDisabled(state, options) ? 'true' : undefined,
        'aria-invalid': () => undefined,
        'data-popup-open': (_, options) => flag((options as PickerOptions).open),
        'data-disabled': (state, options) => flag(isPickerDisabled(state, options)),
        'data-readonly': (_, options) => flag((options as PickerOptions).readOnly),
        'data-required': (_, options) => flag((options as PickerOptions).required),
        'data-empty': (state, options) =>
          flag(!rangeFilled(state as unknown as PickerState, options as PickerOptions)),
        'data-incomplete': (state, options) =>
          flag(rangeIncomplete(state as unknown as PickerState, options as PickerOptions)),
        'data-filled': (state, options) =>
          flag(rangeFilled(state as unknown as PickerState, options as PickerOptions)),
        'data-valid': (state, options) =>
          flag(rangeValid(state as unknown as PickerState, options as PickerOptions) === true),
        'data-invalid': (state, options) =>
          flag(rangeValid(state as unknown as PickerState, options as PickerOptions) === false),
      },
      on: {
        keydown(event, { api }) {
          ;(api as PickerApi).controlKeyDown(event as KeyboardEvent)
        },
        focusin(_, { api }) {
          ;((api as PickerApi).fieldScope() as FieldLike | undefined)?.setFocused(true)
        },
        focusout(event, { el, api, state, options }) {
          const related = (event as FocusEvent).relatedTarget as Element | null
          if (contains(el, related) || (api as PickerApi).isFocusInside(related)) return
          const field = (api as PickerApi).fieldScope() as FieldLike | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') {
            void field.validation.commit(pickerValueOf(state, options))
          }
        },
      },
      bind: (el, part) => {
        const api = part.api as PickerApi
        api.setControl(el as HTMLElement)
        return () => {
          if ((part.state as PickerState).control === el) api.setControl(null)
        }
      },
      state: (state, options) => {
        const view = state as unknown as PickerState
        const opts = options as PickerOptions
        const filled = rangeFilled(view, opts)
        return {
          disabled: isPickerDisabled(view, opts),
          touched: view.field.touched,
          dirty: view.field.dirty,
          valid: rangeValid(view, opts),
          filled,
          focused: view.field.focused,
          readOnly: opts.readOnly,
          required: opts.required,
          empty: !filled,
          incomplete: rangeIncomplete(view, opts),
        }
      },
    }),
    hiddenInput: slot({
      attrs: {
        type: 'text',
        value: (state, options) => {
          const view = state as unknown as PickerState
          const opts = options as PickerOptions
          return rangeFilled(view, opts)
            ? (getDatePickerFieldValue('range', pickerValueOf(view, opts)) as string)
            : ''
        },
        required: (_, options) => flag((options as PickerOptions).required),
        disabled: (state, options) => flag(isPickerDisabled(state, options)),
        style: (state, options) =>
          ((state as PickerState).field.name ?? (options as PickerOptions).name)
            ? namedInputStyle
            : pinnedInputStyle,
        tabindex: '-1',
        'aria-hidden': 'true',
      },
      on: {
        focus(_, { state }) {
          ;(state as PickerState).control?.querySelector<HTMLElement>('input[data-type]')?.focus()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => {
        const { box } = part.state as PickerState
        box.validity = el as HTMLInputElement
        box.validity.setCustomValidity(
          box.error ? pickerModel(part.state, part.options).labels.endBeforeStart : '',
        )
        return () => {
          if (box.validity === el) box.validity = null
        }
      },
    }),
    separator: slot({ attrs: { 'aria-hidden': 'true' } }),
    clear: slot({
      attrs: {
        type: 'button',
        tabindex: '-1',
        'aria-label': (_, options) =>
          (options as PickerOptions).labels?.clear ?? DEFAULT_FIELD_LABELS.clear,
        disabled: (state, options) => flag(isPickerDisabled(state, options)),
        'data-disabled': (state, options) => flag(isPickerDisabled(state, options)),
        'data-empty': (state, options) => {
          const inputs = inputsOf(state as PickerState, options as PickerOptions)
          return flag(inputs.start === null && inputs.end === null)
        },
      },
      on: {
        click(event, { state, options }) {
          if ((options as PickerOptions).readOnly) return
          const { controllers } = (state as PickerState).box
          // Focus lands on the first segment of the start only.
          controllers.end?.clear(event, { focus: false })
          controllers.start?.clear(event)
        },
      },
      state: (state, options) => {
        const inputs = inputsOf(state as PickerState, options as PickerOptions)
        return {
          empty: inputs.start === null && inputs.end === null,
          disabled: isPickerDisabled(state, options),
        }
      },
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }
}

/**
 * A picker of `unit` as a primitive, a range one when `range` (01 · The primitive). The renderer
 * renders no element for the Root: it keeps the Popover's root around it, passes the Popover's
 * open state as `open` and its store as `popover` (`pickerPopoverOf`), and runs `api.openChange`
 * and `api.openChangeComplete` from the Popover's handlers with the author's as `notify` (a
 * canceled request calls no author handler). A range's renderer renders `hiddenInput` as the Control's next sibling.
 */
export function definePicker(name: string, unit: CalendarUnit, range: boolean) {
  const componentName = name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())
  const kind: DatePickerKind = range ? 'range' : 'single'
  return definePrimitive({
    name,
    options: /* @__PURE__ */ defineOptions({
      value: /* @__PURE__ */ opt.value<unknown>({
        controlled: true,
        default: null,
        doc: 'The value, `null` for none.',
      }),
      view: /* @__PURE__ */ opt.value<CalendarView>({
        controlled: true,
        default: unit,
        doc: 'The view the popup calendar shows.',
      }),
      /** The Popover's open state. */
      open: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
      /** The Popover around the picker. */
      popover: /* @__PURE__ */ opt.value<PickerPopover | undefined>({ internal: true }),
      /** The renderer's ref of the hidden input, handed to the field. */
      inputRef: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
      closeOnSelect: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether choosing a value in the popup closes it.',
      }),
      min: /* @__PURE__ */ opt.string({ doc: 'The earliest value that can be chosen.' }),
      max: /* @__PURE__ */ opt.string({ doc: 'The latest value that can be chosen.' }),
      isDateUnavailable: /* @__PURE__ */ opt.callback<(value: any, anchor: any) => boolean>({
        doc: 'Whether a date can be focused but not chosen.',
      }),
      isDateDisabled: /* @__PURE__ */ opt.callback<(value: any) => boolean>({
        doc: 'Whether a date is disabled.',
      }),
      isMonthUnavailable: /* @__PURE__ */ opt.callback<(value: any, anchor: any) => boolean>({
        doc: 'Whether a month can be focused but not chosen.',
      }),
      isMonthDisabled: /* @__PURE__ */ opt.callback<(value: any) => boolean>({
        doc: 'Whether a month is disabled.',
      }),
      isYearUnavailable: /* @__PURE__ */ opt.callback<(value: any, anchor: any) => boolean>({
        doc: 'Whether a year can be focused but not chosen.',
      }),
      isYearDisabled: /* @__PURE__ */ opt.callback<(value: any) => boolean>({
        doc: 'Whether a year is disabled.',
      }),
      locale: /* @__PURE__ */ opt.string({
        default: 'en-US',
        doc: 'The BCP 47 locale of the field, the names and the digits.',
      }),
      firstDayOfWeek: /* @__PURE__ */ opt.number({
        doc: 'The first day of the week, 0 (Sunday) to 6 (Saturday).',
      }),
      visibleMonth: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The first month the popup calendar shows. Use when controlled.',
      }),
      onVisibleMonthChange: /* @__PURE__ */ opt.callback<
        (month: MonthString, details: unknown) => void
      >({ doc: 'Event handler called when the first visible month changes.' }),
      visibleMonths: /* @__PURE__ */ opt.number({ default: 1, doc: 'The number of months shown.' }),
      pageBehavior: /* @__PURE__ */ opt.enum(['visible', 'single'] as const, {
        default: 'visible',
        doc: 'Whether Previous and Next move by every visible page or by one.',
      }),
      fixedWeeks: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether every month shows six weeks.',
      }),
      today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
      timeZone: /* @__PURE__ */ opt.string({
        doc: 'The time zone that decides what today is, when `today` is not given.',
      }),
      labels: /* @__PURE__ */ opt.value<
        Partial<DatePickerLabels & DateFieldLabels & CalendarLabels> | undefined
      >({ doc: 'The texts the picker, its field and its calendar add.' }),
      forceLeadingZeros: /* @__PURE__ */ opt.boolean({
        doc: 'Whether the numeric segments show leading zeros.',
      }),
      placeholderValue: /* @__PURE__ */ opt.string({
        doc: 'The value the segments step from while empty.',
      }),
      autoAdvance: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether focus moves to the next segment once one is complete.',
      }),
      segmentRole: /* @__PURE__ */ opt.enum(['spinbutton', 'textbox'] as const, {
        default: 'spinbutton',
        doc: 'The role of the segments.',
      }),
      autoComplete: /* @__PURE__ */ opt.string({ doc: 'The autofill hint of the field.' }),
      onIncompleteChange: /* @__PURE__ */ opt.callback<
        (parts: FieldParts, details: unknown) => void
      >({ doc: 'Event handler called when the segments change while they form no value.' }),
      disabled: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the component should ignore user interaction.',
      }),
      readOnly: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the user should be unable to change the value.',
      }),
      required: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the user must choose a value before submitting a form.',
      }),
      invalid: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the field is invalid.',
      }),
      name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
      form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the inputs.' }),
      views: /* @__PURE__ */ opt.value<readonly CalendarView[] | undefined>({
        doc: 'The views the user can reach.',
      }),
      columns: /* @__PURE__ */ opt.number({
        doc: 'The number of cells in a row of a month or year grid.',
      }),
      yearsPerPage: /* @__PURE__ */ opt.number({ doc: 'The number of years a year grid shows.' }),
      visibleYear: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The first visible year. Use when controlled.',
      }),
      defaultVisibleYear: /* @__PURE__ */ opt.string({
        doc: 'The first visible year when initially rendered.',
      }),
      onVisibleYearChange: /* @__PURE__ */ opt.callback<
        (year: YearString, details: unknown) => void
      >({ doc: 'Event handler called when the first visible year changes.' }),
      visibleYears: /* @__PURE__ */ opt.number({
        doc: 'The number of years shown side by side.',
      }),
    }),
    uses: [
      /* @__PURE__ */ fieldControl({
        slot: 'control',
        input: 'hiddenInput',
        value: (state: PickerState, options: PickerOptions) => pickerValueOf(state, options),
        disabled: isPickerDisabled,
      }),
      /* @__PURE__ */ pressable({
        slot: 'preset',
        disabled: (state: PickerState, options: PickerOptions, props: PresetProps) =>
          isPresetDisabled(state, options, props),
        native: (_: unknown, props: PresetProps) => props.nativeButton ?? true,
      }),
    ],
    state: () => ({
      pageMonth: undefined as MonthString | undefined,
      pageYear: undefined as YearString | undefined,
      inputs: undefined as DateRangeInputs | undefined,
      control: null as HTMLElement | null,
      labelledBy: undefined as string | undefined,
      hydrated: false,
      box: {
        unit,
        kind,
        name: componentName,
        origin: DEFAULT_DATE_PICKER_ORIGIN,
        trigger: null,
        controllers: {},
        memo: new Map(),
      } as PickerBox,
    }),
    client: () => ({ hydrated: true }),
    api: (context): Omit<PickerApi, 'fieldScope'> => {
      const { instance } = context
      const box = (context.state as unknown as PickerState).box
      const view = () => viewOf(instance)
      if (process.env.NODE_ENV !== 'production') {
        const options = view()[1]
        checkDatePickerValueProps({
          componentName,
          kind,
          unit,
          value: options.value,
          defaultValue: options.defaultValue,
        })
      }

      const setVisibleMonth = (month: MonthString, details: any) => {
        view()[1].onVisibleMonthChange?.(month, details)
        if (details.isCanceled) return false
        context.set('pageMonth' as never, month as never)
        return true
      }
      const setVisibleYear = (year: YearString, details: any) => {
        view()[1].onVisibleYearChange?.(year, details)
        if (details.isCanceled) return false
        context.set('pageYear' as never, year as never)
        return true
      }
      const showPage = (page: Partial<DatePickerPage> | null, event: Event | undefined) => {
        if (page?.visibleMonth) {
          setVisibleMonth(page.visibleMonth, createChangeEventDetails(REASONS.none, event))
        } else if (page?.visibleYear) {
          setVisibleYear(page.visibleYear, createChangeEventDetails(REASONS.none, event))
        }
      }
      const setView = (next: CalendarView, details: any) =>
        context.change('view', next as never, {
          reason: details.reason as never,
          event: details.event,
          shared: details as never,
        })
      const followValue = (value: DatePickerValue, event?: Event) =>
        showPage(
          getDatePickerFollowPage({ ...pageOptionsOf(...view()), from: 'value', value }),
          event,
        )
      const setValue = (next: DatePickerValue, details: any) => {
        const ok = context.change('value', next as never, {
          reason: details.reason as never,
          event: details.event,
          shared: details as never,
        })
        if (ok) followValue(next, details.event)
        return ok
      }
      const setOpen = (open: boolean, details: object) => view()[1].popover?.setOpen(open, details)
      let previousValue = pickerValueOf(...view())
      context.own(
        instance.watch((tracker) => {
          const { state, options } = instance.view(tracker)
          const value = pickerValueOf(state, options)
          const changed = !isDatePickerValueEqual(kind, previousValue, value)
          previousValue = value
          if (changed && options.open) followValue(value)
          if (range) {
            syncValidity(
              instance,
              state as unknown as PickerState,
              options as unknown as PickerOptions,
            )
          }
        }),
      )

      return {
        ...pickerCommonApi(context, getDatePickerInitialFocus),
        setValue,
        setVisibleMonth,
        setVisibleYear,
        setView,
        pick(next, details) {
          const [state, options] = view()
          const result = resolveDatePickerPick(
            kind,
            pickerValueOf(state, options),
            next,
            options.closeOnSelect,
          )
          if (result.changed && !setValue(result.value, details)) return
          if (result.close) {
            setOpen(false, createChangeEventDetails(REASONS.itemPress, details.event))
          }
        },
        setInput(type, date, details) {
          const [state, options] = view()
          // Two inputs can change in one event (Clear): the second reads what the first left.
          const previous = box.pending?.inputs ?? inputsOf(state, options)
          const value = box.pending?.value ?? pickerValueOf(state, options)
          const change = applyDateRangeInput(previous, type, date, value as DatePickerRange | null)
          if (!box.pending) queueMicrotask(() => (box.pending = undefined))
          box.pending = { inputs: change.inputs, value }
          context.set('inputs' as never, change.inputs as never)
          if (change.commit) {
            if (setValue(change.commit.value, details)) {
              box.pending.value = change.commit.value
            } else {
              box.pending.inputs = previous
              context.set('inputs' as never, previous as never)
            }
          } else if (date) {
            showPage(
              getDatePickerFollowPage({ ...pageOptionsOf(...view()), from: 'input', value: date }),
              details.event,
            )
          }
        },
        followParts(parts, event) {
          showPage(
            getDatePickerFollowPage({ ...pageOptionsOf(...view()), from: 'parts', parts }),
            event,
          )
        },
        openChange(open, details, notify) {
          const [state, options] = view()
          if (open && (options.readOnly || isPickerDisabled(state, options))) {
            details.cancel()
            return false
          }
          if (open) {
            if (details.reason !== REASONS.keyboard) {
              box.origin = { from: 'trigger', segment: null }
            }
            showPage(
              getDatePickerOpenPage({
                ...pageOptionsOf(state, options),
                value: pickerValueOf(state, options),
                today: todayOf(state, options),
              }),
              details.event,
            )
          }
          notify?.(open, details)
          return true
        },
        openChangeComplete(open, notify) {
          if (!open) {
            const [state, options] = view()
            const reset = getDatePickerViewReset(
              viewShown(state, options),
              options.defaultView ?? unit,
              unit,
            )
            if (reset) setView(reset, createChangeEventDetails(REASONS.none))
          }
          notify?.(open)
        },
      }
    },
    slots: () => pickerSlots(),
  })
}
