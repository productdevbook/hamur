import {
  DEFAULT_TIME_LIST_STEP,
  REASONS,
  TIME_LIST_WARN_SIZE,
  applyTimeColumnPick,
  applyTimeRangeInput,
  createChangeEventDetails,
  emptyFieldParts,
  getListboxTargetIndex,
  getTimeColumnOptions,
  getTimeListOptions,
  getTimePickerColumnTypes,
  getTimePickerInitialKey,
  getTimeRangeEndSlots,
  getTimeSlots,
  getTimePickerLabels,
  getTimePickerTriggerLabel,
  isFieldComplete,
  isTimeAllowed,
  isTimePickerValueEqual,
  partsFromValue,
  readTimePickerValue,
  resolveFieldConfig,
  resolveTimePickerPreset,
  resolveTimeRangeInputs,
  syncTimeRangeInputs,
  valueFromParts,
} from '@hamur/ui-core'
import type {
  DateFieldLabels,
  DatePickerRange,
  DatePickerValue,
  FieldConfig,
  FieldParts,
  ListboxMove,
  TimeGranularity,
  TimePickerColumnType,
  TimePickerLabels,
  TimePickerListboxType,
  TimePickerOption,
  TimePickerValue,
  TimeRange,
  TimeString,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { closest } from '@hamur/ui-utils/shadowDom'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { warn } from '@hamur/ui-utils/warn'
import { DEFAULT_DATE_PICKER_ORIGIN } from './datePicker'
import { getCurrentTime } from './calendar'
import {
  inputsOf,
  isPickerDisabled,
  isPresetDisabled,
  pickerCommonApi,
  pickerModel,
  pickerSlots,
  pickerValueOf,
  rangePickerTags,
  remember,
  syncValidity,
  todayOf,
} from './picker-primitive'
import type {
  PickerApi,
  PickerBox,
  PickerModel,
  PickerOptions,
  PickerState,
  PickerTimeUnit,
  PresetProps,
} from './picker-primitive'
import { Frame, Timeout } from './popups/timeout'
import { getSegmentFieldController } from './segment-field'

/**
 * The picker layer of TimePicker and TimeRangePicker (01 · The primitive): the shared picker
 * (`picker-primitive`) of unit `time`. The Control and a range's Inputs are TimeField Roots, the
 * Trigger, Portal, Positioner, Popup and Close are the Popover's, and the popup holds a List of
 * times, Columns of per-unit listboxes, or both: each a listbox with a roving tab stop, where the
 * arrow keys move focus and Enter, Space or a press picks. A Column writes its segment into the
 * field's own parts, so the segments and the columns are one model.
 */

/** Which field the popup edits: a single picker's, or a range's start or end. */
type FieldKey = 'single' | 'start' | 'end'

export interface TimePickerState extends PickerState {
  /** The partial parts each field reported, until it holds a whole time again. */
  readonly parts: Partial<Record<FieldKey, FieldParts>>
  /** The option each listbox has focus on, since the popup opened. */
  readonly highlight: Partial<Record<TimePickerListboxType, string>>
  /** A range's input the popup edits. */
  readonly active: 'start' | 'end'
  /** A range's start picked in the List, kept until its end is picked. */
  readonly pendingStart: string | null
  readonly box: TimePickerBox
}

export interface TimePickerBox extends PickerBox {
  columns?: Map<TimePickerColumnType, HTMLElement> | undefined
  frame?: Frame | undefined
  typeahead?: { listbox: TimePickerListboxType; text: string; timeout: Timeout } | undefined
}

/** An option as a listbox renders it: with whether it holds the listbox's tab stop. */
export interface TimePickerOptionView extends TimePickerOption {
  /** Whether it holds its listbox's tab stop (and focus, while focus is in the listbox). */
  highlighted: boolean
}

/** What a List or a Column renders. */
export interface TimePickerListboxView {
  readonly options: TimePickerOptionView[]
  /** Whether no option can be chosen. */
  readonly empty: boolean
}

/** The props of the List and of a Column that change what it lists. */
export interface TimePickerListboxProps {
  readonly step?: number | undefined
  readonly hideUnavailable?: boolean | undefined
}

/** The api of a time picker: the picker's, and the listboxes' keys and picks. */
export interface TimePickerApi extends PickerApi {
  /** Picks an option: the List sets the time, a Column its segment. */
  pickOption(option: TimePickerOption, event: Event): void
  /** The keys of a List or a Column (`el`): moves, picks, type-ahead, and Left/Right between Columns. */
  listboxKeyDown(
    type: TimePickerListboxType,
    el: HTMLElement,
    event: KeyboardEvent,
    props: TimePickerListboxProps,
  ): void
  /** Hands a Column's element to the picker (its order among the Columns); returns its release. */
  registerColumn(type: TimePickerColumnType, el: HTMLElement): () => void
}

const flag = (value: unknown) => (value ? '' : undefined)

const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as TimePickerState,
    instance.options as unknown as PickerOptions,
  ] as const

/** The option a time picker's popup focuses when it opens: the tab stop of its first listbox. */
const TIME_PICKER_INITIAL_FOCUS_SELECTOR = '[role="option"][tabindex="0"]'

/** A time picker's field configuration: its cycle, segments and steps, as the field resolves them. */
export function timePickerConfigOf(state: unknown, options: unknown): FieldConfig {
  const { box } = state as PickerState
  const opts = options as PickerOptions
  return remember(
    box,
    'config',
    [opts.locale, opts.hourCycle, opts.granularity, opts.step, opts.forceLeadingZeros],
    () =>
      resolveFieldConfig({
        kind: 'time',
        locale: opts.locale,
        hourCycle: opts.hourCycle,
        granularity: opts.granularity,
        step: opts.step,
        forceLeadingZeros: opts.forceLeadingZeros,
      }),
  )
}

/** Whether a time picker's field holds a time `min`, `max` or `isTimeUnavailable` rule out. */
const isTimeRuledOut = (options: PickerOptions, time: string | null) =>
  time != null &&
  !isTimeAllowed(time, {
    min: options.min,
    max: options.max,
    isTimeUnavailable: options.isTimeUnavailable,
  })

/** The field options of a time picker's Control or range Input (`getPickerFieldProps`). */
function timeFieldProps(
  instance: AnyInstance,
  type: 'start' | 'end' | undefined,
  state: PickerState,
  options: PickerOptions,
): Record<string, unknown> {
  const { box } = state
  const model = pickerModel(state, options)
  const name = type ? (state.field.name ?? options.name) : options.name
  const value = (type ? model.inputs![type] : model.value) as string | null
  const unavailable = isTimeRuledOut(options, value)
  const invalid =
    options.invalid ||
    (type !== undefined && state.field.valid === false) ||
    (type === 'end' && model.error !== null) ||
    unavailable
  return remember(
    box,
    `field ${type ?? ''}`,
    [
      value,
      model.open,
      model.disabled,
      model.labels,
      invalid,
      unavailable,
      name,
      options.min,
      options.max,
      options.locale,
      options.hourCycle,
      options.granularity,
      options.step,
      options.forceLeadingZeros,
      options.placeholderValue,
      options.autoAdvance,
      options.segmentRole,
      options.labels,
      options.readOnly,
      options.required,
      options.form,
      options.inputRef,
    ],
    () => {
      const api = instance.api as unknown as PickerApi
      const props: Record<string, unknown> = {
        kind: 'time',
        value,
        onValueChange: type
          ? (next: string | null, details: unknown) => api.setInput(type, next, details)
          : (next: DatePickerValue, details: unknown) => api.setValue(next, details),
        onIncompleteChange: (parts: FieldParts, details: { event: Event }) => {
          api.followParts(parts, details.event, type)
          const own = instance.options as unknown as PickerOptions
          own.onIncompleteChange?.(parts, details)
        },
        min: options.min,
        max: options.max,
        hourCycle: options.hourCycle,
        granularity: options.granularity,
        step: options.step,
        locale: options.locale,
        forceLeadingZeros: options.forceLeadingZeros,
        placeholderValue: options.placeholderValue,
        autoAdvance: options.autoAdvance,
        segmentRole: options.segmentRole,
        labels: unavailable
          ? { ...options.labels, unavailableTime: (model.labels as TimePickerLabels).unavailable }
          : options.labels,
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

/** The picker layer's time unit (`PickerBox['time']`). */
const timeUnit: PickerTimeUnit = {
  readValue: (kind, value) => readTimePickerValue(kind, value).value as unknown as DatePickerValue,
  syncInputs: (inputs, value, overnight) =>
    syncTimeRangeInputs(inputs, value as unknown as TimeRange | null, overnight),
  labels: (labels) =>
    getTimePickerLabels(labels as Partial<TimePickerLabels> | undefined) as unknown as ReturnType<
      PickerTimeUnit['labels']
    >,
  rangeError: (inputs, overnight) => resolveTimeRangeInputs(inputs, overnight).error,
  now: () => getCurrentTime(),
  fieldProps: timeFieldProps,
  triggerProps(state, options, model: PickerModel, disabled) {
    const config = timePickerConfigOf(state, options)
    return remember(state.box, 'trigger', [model, config, disabled], () => ({
      'aria-label': getTimePickerTriggerLabel(
        model.kind,
        model.labels as unknown as TimePickerLabels,
        config,
        model.value as unknown as TimePickerValue,
      ),
      'aria-disabled': model.readOnly || undefined,
      disabled: model.disabled || disabled,
    }))
  },
  preset: (value, now) =>
    resolveTimePickerPreset(value as TimePickerValue, now) as unknown as DatePickerValue,
  isEqual: (kind, a, b) =>
    isTimePickerValueEqual(kind, a as unknown as TimePickerValue, b as unknown as TimePickerValue),
  initialFocus: (popup) =>
    popup?.querySelector<HTMLElement>(TIME_PICKER_INITIAL_FOCUS_SELECTOR) ?? null,
}

const boundsOf = (options: PickerOptions) => ({
  min: options.min,
  max: options.max,
  isTimeUnavailable: options.isTimeUnavailable,
})

const fieldKeyOf = (state: TimePickerState): FieldKey =>
  state.box.kind === 'single' ? 'single' : state.active

/** The time in the field the popup edits, `null` while it holds none. */
function fieldTimeOf(state: TimePickerState, options: PickerOptions): string | null {
  if (state.box.kind === 'single') return pickerValueOf(state, options) as string | null
  return inputsOf(state, options)[state.active]
}

/** The parts the Columns show: the field's partial parts, else its time's. */
function columnPartsOf(state: TimePickerState, options: PickerOptions, config: FieldConfig) {
  const time = fieldTimeOf(state, options)
  return (
    state.parts[fieldKeyOf(state)] ??
    (time ? partsFromValue(config, time) : null) ??
    emptyFieldParts()
  )
}

/** The start a range's end list counts from: the one picked in the List, else the typed one. */
const rangeStartOf = (state: TimePickerState, options: PickerOptions) =>
  state.pendingStart ?? inputsOf(state, options).start

const withStop = (
  state: TimePickerState,
  options: PickerOptions,
  config: FieldConfig,
  type: TimePickerListboxType,
  list: TimePickerOption[],
): TimePickerListboxView => {
  const wanted = state.highlight[type]
  const stop =
    wanted !== undefined && list.some((option) => option.key === wanted)
      ? wanted
      : getTimePickerInitialKey(config, list, {
          time: fieldTimeOf(state, options),
          now: todayOf(state, options),
        })
  return {
    options: list.map((option) => ({ ...option, highlighted: option.key === stop })),
    empty: list.every((option) => option.unavailable),
  }
}

/** The List's options: the slots at its `step`, a range's ends after the start once it has one. */
export function getTimePickerListView(
  state: unknown,
  options: unknown,
  props: TimePickerListboxProps = {},
): TimePickerListboxView {
  const view = state as TimePickerState
  const opts = options as PickerOptions
  const config = timePickerConfigOf(view, opts)
  const value = pickerValueOf(view, opts) as unknown as TimePickerValue
  const range = view.box.kind === 'range'
  const start = range && view.active === 'end' ? rangeStartOf(view, opts) : null
  const selected = range
    ? view.active === 'start'
      ? (view.pendingStart ?? (value as TimeRange | null)?.start ?? null)
      : ((value as TimeRange | null)?.end ?? inputsOf(view, opts).end)
    : (value as string | null)
  return remember(
    view.box,
    `list ${props.step ?? ''} ${props.hideUnavailable ? 1 : 0}`,
    [
      config,
      selected,
      start,
      view.highlight.list,
      view.active,
      opts.min,
      opts.max,
      opts.isTimeUnavailable,
      opts.overnight,
      todayOf(view, opts),
      fieldTimeOf(view, opts),
    ],
    () => {
      const step = props.step ?? DEFAULT_TIME_LIST_STEP
      const all = getTimeSlots({
        min: opts.min,
        max: opts.max,
        step,
        granularity: config.granularity as TimeGranularity,
      })
      if (process.env.NODE_ENV !== 'production')
        checkListStep(view.box.name, step, opts, all.length)
      const slots = start ? getTimeRangeEndSlots(all, start, Boolean(opts.overnight)) : all
      return withStop(
        view,
        opts,
        config,
        'list',
        getTimeListOptions(config, slots, {
          ...boundsOf(opts),
          value: selected,
          hideUnavailable: props.hideUnavailable,
        }),
      )
    },
  )
}

const warned = new Set<string>()

function checkListStep(name: string, step: number, options: PickerOptions, count: number) {
  const root = options.step
  if (root && root > 0 && Math.abs(step / root - Math.round(step / root)) > 1e-9) {
    const message =
      `${name}: the List's \`step\` (${step}) is not a multiple of the Root's \`step\` (${root}), ` +
      'so the List offers times the field marks as a step mismatch. Pass a multiple of it.'
    if (!warned.has(message)) {
      warned.add(message)
      warn(message)
    }
  }
  if (count > TIME_LIST_WARN_SIZE) {
    const message =
      `${name}: the List has ${count} options, more than ${TIME_LIST_WARN_SIZE}, which is slow to ` +
      'browse with a screen reader. Use Columns for times to the minute, or a larger `step`.'
    if (!warned.has(message)) {
      warned.add(message)
      warn(message)
    }
  }
}

/** A Column's options: its segment's numbers at its `step`, available as the parts allow. */
export function getTimePickerColumnView(
  state: unknown,
  options: unknown,
  type: TimePickerColumnType,
  props: TimePickerListboxProps = {},
): TimePickerListboxView {
  const view = state as TimePickerState
  const opts = options as PickerOptions
  const config = timePickerConfigOf(view, opts)
  const parts = columnPartsOf(view, opts, config)
  return remember(
    view.box,
    `column ${type} ${props.step ?? ''} ${props.hideUnavailable ? 1 : 0}`,
    [
      config,
      parts.hour,
      parts.minute,
      parts.second,
      parts.dayPeriod,
      view.highlight[type],
      opts.min,
      opts.max,
      opts.isTimeUnavailable,
      todayOf(view, opts),
      fieldTimeOf(view, opts),
    ],
    () =>
      withStop(
        view,
        opts,
        config,
        type,
        getTimeColumnOptions(config, parts, type, {
          ...boundsOf(opts),
          step: props.step,
          hideUnavailable: props.hideUnavailable,
        }),
      ),
  )
}

/** The Columns the field shows, in its order: what the Columns part renders by default. */
export const getTimePickerColumns = (state: unknown, options: unknown) =>
  getTimePickerColumnTypes(timePickerConfigOf(state, options))

/** A Column's visible name ("Hours"), the text of its ColumnLabel. */
export function getTimePickerColumnLabel(
  state: unknown,
  options: unknown,
  type: TimePickerColumnType,
) {
  const labels = pickerModel(state, options).labels as TimePickerLabels
  return labels[`${type}Column`]
}

/** Scrolls `option` into its listbox only (never the page): centred, or just into view. */
function revealOption(listbox: HTMLElement, option: HTMLElement | null, center: boolean) {
  if (!option) return
  const outer = listbox.getBoundingClientRect()
  const inner = option.getBoundingClientRect()
  if (center) {
    listbox.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2
  } else if (inner.top < outer.top) {
    listbox.scrollTop -= outer.top - inner.top
  } else if (inner.bottom > outer.bottom) {
    listbox.scrollTop += inner.bottom - outer.bottom
  }
}

const optionIn = (listbox: Element, key: string) =>
  [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (element) => element.getAttribute('data-value') === key,
  ) ?? null

const tabStopIn = (listbox: Element | null | undefined) =>
  listbox?.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ?? null

const MOVES: Record<string, ListboxMove> = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  Home: 'first',
  End: 'last',
  PageUp: 'pageUp',
  PageDown: 'pageDown',
}

const TYPEAHEAD_RESET_MS = 1000

const isRtl = (el: Element) => ownerWindow(el).getComputedStyle(el).direction === 'rtl'

/** The options every time picker has; a range adds `overnight`. */
const timePickerOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown>({
    controlled: true,
    default: null,
    doc: 'The value, `null` for none.',
  }),
  /** The Popover's open state. */
  open: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
  /** The Popover around the picker. */
  popover: /* @__PURE__ */ opt.value<PickerOptions['popover']>({ internal: true }),
  /** The renderer's ref of the hidden input, handed to the field. */
  inputRef: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
  closeOnSelect: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether choosing a time in the popup closes it.',
  }),
  min: /* @__PURE__ */ opt.string({ doc: 'The earliest time that can be chosen.' }),
  max: /* @__PURE__ */ opt.string({
    doc: 'The latest time that can be chosen. A `min` after `max` wraps across midnight.',
  }),
  isTimeUnavailable: /* @__PURE__ */ opt.callback<(time: TimeString) => boolean>({
    doc: 'Whether a time cannot be chosen.',
  }),
  locale: /* @__PURE__ */ opt.string({
    default: 'en-US',
    doc: 'The BCP 47 locale of the field, the hour cycle and the digits.',
  }),
  now: /* @__PURE__ */ opt.string({
    doc: 'The time now. Read from the clock on open when missing.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<TimePickerLabels & DateFieldLabels> | undefined>({
    doc: 'The texts the picker and its field add.',
  }),
  hourCycle: /* @__PURE__ */ opt.enum([12, 24] as const, {
    doc: "The hour cycle, 12 (with a day period) or 24. The locale's by default.",
  }),
  granularity: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'millisecond'] as const, {
    doc: 'The finest segment shown.',
  }),
  step: /* @__PURE__ */ opt.number({ doc: 'The native `step` in seconds.' }),
  forceLeadingZeros: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the hour shows a leading zero.',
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
  onIncompleteChange: /* @__PURE__ */ opt.callback<(parts: FieldParts, details: unknown) => void>({
    doc: 'Event handler called when the segments change while they form no value.',
  }),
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
})

const rangeOptions = /* @__PURE__ */ defineOptions({
  overnight: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether an end at or before the start is on the next day.',
  }),
})

const listboxProps = () => ({
  step: /* @__PURE__ */ opt.number({ doc: 'The step between options, in seconds for the List.' }),
  hideUnavailable: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether options that cannot be chosen are left out.',
  }),
  /** The author's name, which replaces the default one. */
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
})

type ListboxPartProps = TimePickerListboxProps & {
  type?: TimePickerColumnType
  'aria-label'?: string
  'aria-labelledby'?: string
}

const labelOf = (state: unknown, options: unknown, props: ListboxPartProps, fallback: string) =>
  props['aria-labelledby'] != null ? undefined : (props['aria-label'] ?? fallback)

/**
 * A time picker as a primitive, a range one when `range` (01 · The primitive). As the date pickers,
 * the renderer renders no element for the Root and keeps the Popover's root around it.
 */
export function defineTimePicker(name: string, range: boolean) {
  const componentName = name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())
  return definePrimitive({
    name,
    options: range ? { ...timePickerOptions, ...rangeOptions } : timePickerOptions,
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
      inputs: undefined as PickerState['inputs'],
      control: null as HTMLElement | null,
      labelledBy: undefined as string | undefined,
      hydrated: false,
      parts: {} as TimePickerState['parts'],
      highlight: {} as TimePickerState['highlight'],
      active: 'start' as 'start' | 'end',
      pendingStart: null as string | null,
      box: {
        unit: 'time',
        time: timeUnit,
        kind: range ? 'range' : 'single',
        name: componentName,
        origin: DEFAULT_DATE_PICKER_ORIGIN,
        trigger: null,
        controllers: {},
        memo: new Map(),
      } as TimePickerBox,
    }),
    client: () => ({ hydrated: true }),
    api: (context): Omit<TimePickerApi, 'fieldScope'> => {
      const { instance } = context
      const box = (context.state as unknown as TimePickerState).box
      const view = () => viewOf(instance)
      const set = (key: string, value: unknown) => context.set(key as never, value as never)
      const setOpen = (open: boolean, details: object) => view()[1].popover?.setOpen(open, details)
      const later = (fn: () => void) => (box.frame ??= new Frame()).request(fn)
      context.own(() => {
        box.frame?.cancel()
        box.typeahead?.timeout.clear()
      })
      if (range) {
        context.own(
          instance.watch((tracker) => {
            const { state, options } = instance.view(tracker)
            syncValidity(
              instance,
              state as unknown as PickerState,
              options as unknown as PickerOptions,
            )
          }),
        )
      }
      const clearParts = (key: FieldKey) => {
        const { parts } = view()[0]
        if (parts[key]) set('parts', { ...parts, [key]: undefined })
      }
      const setValue = (next: DatePickerValue, details: any) => {
        const ok = context.change('value', next as never, {
          reason: details.reason as never,
          event: details.event,
          shared: details as never,
        })
        if (ok && next != null) clearParts('single')
        return ok
      }
      const pick = (next: DatePickerValue, details: any) => {
        const [state, options] = view()
        const current = pickerValueOf(state, options)
        const changed = !isTimePickerValueEqual(box.kind, current as never, next as never)
        if (changed && !setValue(next, details)) return
        if (options.closeOnSelect && next != null) {
          setOpen(false, createChangeEventDetails(REASONS.itemPress, details.event))
        }
      }
      const setInput = (type: 'start' | 'end', time: string | null, details: any) => {
        const [state, options] = view()
        const previous = box.pending?.inputs ?? inputsOf(state, options)
        const value = box.pending?.value ?? pickerValueOf(state, options)
        const change = applyTimeRangeInput(
          previous,
          type,
          time,
          value as unknown as TimeRange | null,
          Boolean(options.overnight),
        )
        if (!box.pending) queueMicrotask(() => (box.pending = undefined))
        box.pending = { inputs: change.inputs, value }
        set('inputs', change.inputs)
        if (time) clearParts(type)
        if (change.commit) {
          if (setValue(change.commit.value as unknown as DatePickerValue, details)) {
            box.pending.value = change.commit.value as unknown as DatePickerValue
          } else {
            box.pending.inputs = previous
            set('inputs', previous)
          }
        }
      }
      const columnsInOrder = () =>
        [...(box.columns?.values() ?? [])]
          .filter((element) => element.isConnected)
          .sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1))
      const focusIn = (listbox: Element | null | undefined) => {
        const option = tabStopIn(listbox)
        if (!option) return
        option.focus({ preventScroll: true })
        revealOption(listbox as HTMLElement, option, false)
      }
      const highlight = (type: TimePickerListboxType, key: string | undefined) => {
        const current = view()[0].highlight
        if (current[type] !== key) set('highlight', { ...current, [type]: key })
      }
      const pickTime = (time: string, details: any) => {
        const [state, options] = view()
        if (box.kind === 'single') {
          pick(time as DatePickerValue, details)
          return
        }
        if (state.active === 'start') {
          set('pendingStart', time)
          set('active', 'end')
          highlight('list', undefined)
          const listbox = closest(details.event?.target as Element, '[role="listbox"]')
          later(() => focusIn(listbox))
          return
        }
        const start = rangeStartOf(state, options)
        const next = start ? { start, end: time } : null
        if (next && !resolveTimeRangeInputs(next, Boolean(options.overnight)).error) {
          set('pendingStart', null)
          pick(next as unknown as DatePickerRange, details)
        } else {
          setInput('end', time, details)
        }
      }
      const pickColumn = (type: TimePickerColumnType, value: number, details: any) => {
        const [state, options] = view()
        const config = timePickerConfigOf(state, options)
        const key = fieldKeyOf(state)
        const next = applyTimeColumnPick(columnPartsOf(state, options, config), type, value)
        if (config.granularity === 'millisecond' && next.millisecond === null) {
          const time = valueFromParts(config, { ...next, millisecond: 0 })
          if (time) {
            const min = options.min && partsFromValue(config, options.min)
            const sameSecond = options.min?.slice(0, 8) === time.slice(0, 8)
            next.millisecond =
              min && sameSecond && !isTimeAllowed(time, options) ? min.millisecond : 0
          }
        }
        const controller =
          key === 'single' ? getSegmentFieldController(state.control) : box.controllers[key]
        highlight(type, String(value))
        if (controller) {
          controller.setParts(next, details.reason, details.event)
        } else {
          set('parts', { ...view()[0].parts, [key]: next })
        }
        const columns = columnsInOrder()
        const own = box.columns?.get(type)
        const index = own ? columns.indexOf(own) : -1
        const last = index === columns.length - 1
        if (options.closeOnSelect && last && isFieldComplete(config, next)) {
          if (key === 'start') {
            set('active', 'end')
            set('highlight', {})
            later(() => focusIn(columnsInOrder()[0]))
            return
          }
          setOpen(false, createChangeEventDetails(REASONS.itemPress, details.event))
          return
        }
        const following = columns[index + 1]
        if (following) later(() => focusIn(following))
      }
      const move = (type: TimePickerListboxType, el: HTMLElement, key: string | undefined) => {
        highlight(type, key)
        if (key === undefined) return
        const option = optionIn(el, key)
        option?.focus({ preventScroll: true })
        revealOption(el, option, false)
      }
      const listboxViewOf = (type: TimePickerListboxType, props: TimePickerListboxProps) => {
        const [state, options] = view()
        return type === 'list'
          ? getTimePickerListView(state, options, props)
          : getTimePickerColumnView(state, options, type, props)
      }
      const typeAhead = (
        type: TimePickerListboxType,
        el: HTMLElement,
        listbox: TimePickerListboxView,
        from: number,
        key: string,
      ) => {
        const typed = box.typeahead
        const text =
          typed && typed.listbox === type && typed.timeout.isStarted() ? typed.text + key : key
        const timeout = typed?.timeout ?? new Timeout()
        box.typeahead = { listbox: type, text, timeout }
        timeout.start(TYPEAHEAD_RESET_MS, () => {
          if (box.typeahead) box.typeahead.text = ''
        })
        const lower = text.toLowerCase()
        const repeated = [...lower].every((character) => character === lower[0])
        const search = repeated ? lower[0]! : lower
        const names = (option: TimePickerOption) => {
          const name = (
            type === 'list' ? option.label : (option.name ?? option.label)
          ).toLowerCase()
          return [name, name.replace(/^0+(?=\d)/, '')]
        }
        const { options } = listbox
        const start = repeated || from < 0 ? from + 1 : from
        for (let offset = 0; offset < options.length; offset += 1) {
          const option = options[(start + offset + options.length) % options.length]!
          if (option.unavailable) continue
          if (names(option).some((name) => name.startsWith(search))) {
            move(type, el, option.key)
            return true
          }
        }
        return false
      }

      return {
        ...pickerCommonApi(context, (container) =>
          container
            ? container.querySelector<HTMLElement>(TIME_PICKER_INITIAL_FOCUS_SELECTOR)
            : null,
        ),
        setValue,
        pick,
        setInput,
        followParts(parts, _event, type) {
          const key: FieldKey = type ?? 'single'
          set('parts', { ...view()[0].parts, [key]: parts })
        },
        setVisibleMonth: () => false,
        setVisibleYear: () => false,
        setView: () => false,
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
            box.today = undefined
            const end = closest(box.origin.segment, '[data-type="end"]')
            set('active', box.kind === 'range' && end ? 'end' : 'start')
            set('highlight', {})
            set('pendingStart', null)
          } else if (state.pendingStart !== null) {
            set('pendingStart', null)
          }
          notify?.(open, details)
          return true
        },
        openChangeComplete(open, notify) {
          notify?.(open)
        },
        pickOption(option, event) {
          const [state, options] = view()
          if (option.unavailable || options.readOnly || isPickerDisabled(state, options)) return
          const details = createChangeEventDetails(
            event.type === 'keydown' ? REASONS.keyboard : REASONS.itemPress,
            event,
          )
          if (option.listbox === 'list') {
            highlight('list', option.key)
            pickTime(option.value as string, details)
          } else {
            pickColumn(option.listbox, option.value as number, details)
          }
        },
        listboxKeyDown(type, el, event, props) {
          if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
          if (event.altKey && event.key !== 'ArrowUp') return
          if (event.altKey) return
          const listbox = listboxViewOf(type, props)
          const { options } = listbox
          const target = closest(event.target as Element, '[role="option"]')
          const current =
            target?.getAttribute('data-value') ?? options.find((o) => o.highlighted)?.key
          const from = options.findIndex((option) => option.key === current)
          const moveTo = MOVES[event.key]
          if (moveTo) {
            event.preventDefault()
            const index = getListboxTargetIndex({
              move: moveTo,
              from,
              count: options.length,
              isDisabled: (index) => options[index]!.unavailable,
              loop: false,
            })
            if (index != null) move(type, el, options[index]!.key)
            return
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            const option = options[from]
            if (option) (instance.api as unknown as TimePickerApi).pickOption(option, event)
            return
          }
          if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && type !== 'list') {
            event.preventDefault()
            const columns = columnsInOrder()
            const own = columns.indexOf(box.columns?.get(type) as HTMLElement)
            const forward = (event.key === 'ArrowRight') !== isRtl(el)
            focusIn(columns[own + (forward ? 1 : -1)])
            return
          }
          if (event.key.length === 1 && event.key !== ' ') {
            if (typeAhead(type, el, listbox, from, event.key)) event.preventDefault()
          }
        },
        registerColumn(type, el) {
          const columns = (box.columns ??= new Map())
          columns.set(type, el)
          return () => {
            if (columns.get(type) === el) columns.delete(type)
          }
        },
      }
    },
    slots: (slot) => ({
      ...pickerSlots(),
      list: slot({
        props: listboxProps(),
        attrs: {
          role: 'listbox',
          'aria-label': (state, options, props) =>
            labelOf(
              state,
              options,
              props as ListboxPartProps,
              (pickerModel(state, options).labels as TimePickerLabels).list,
            ),
          'aria-labelledby': (_, __, props) => (props as ListboxPartProps)['aria-labelledby'],
          'aria-orientation': 'vertical',
          'data-empty': (state, options, props) =>
            flag(getTimePickerListView(state, options, props as ListboxPartProps).empty),
        },
        on: {
          keydown(event, { api, el, props }) {
            ;(api as TimePickerApi).listboxKeyDown('list', el as HTMLElement, event, propsOf(props))
          },
        },
        bind: (el) => revealOnMount(el as HTMLElement),
        state: (state, options, props) => ({
          empty: getTimePickerListView(state, options, props as ListboxPartProps).empty,
        }),
      }),
      columns: slot({
        props: {
          'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
          'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        },
        attrs: {
          role: 'group',
          'aria-label': (state, options, props) =>
            labelOf(
              state,
              options,
              props as ListboxPartProps,
              pickerModel(state, options).labels.popup,
            ),
          'aria-labelledby': (_, __, props) => (props as ListboxPartProps)['aria-labelledby'],
        },
      }),
      column: slot({
        props: {
          type: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'dayPeriod'] as const, {
            doc: 'The segment the column lists.',
          }),
          ...listboxProps(),
        },
        present: (state, options, props) =>
          getTimePickerColumns(state, options).includes(
            (props as ListboxPartProps).type as TimePickerColumnType,
          ),
        instant: true,
        attrs: {
          role: 'listbox',
          'aria-label': (state, options, props) =>
            labelOf(
              state,
              options,
              props as ListboxPartProps,
              getTimePickerColumnLabel(state, options, (props as ListboxPartProps).type!),
            ),
          'aria-labelledby': (_, __, props) => (props as ListboxPartProps)['aria-labelledby'],
          'aria-orientation': 'vertical',
          'data-type': (_, __, props) => (props as ListboxPartProps).type,
        },
        on: {
          keydown(event, { api, el, props }) {
            ;(api as TimePickerApi).listboxKeyDown(
              (props as ListboxPartProps).type!,
              el as HTMLElement,
              event,
              propsOf(props),
            )
          },
        },
        bind: (el, part) => {
          const type = (part.props as ListboxPartProps).type!
          const release = (part.api as TimePickerApi).registerColumn(type, el as HTMLElement)
          const unbind = revealOnMount(el as HTMLElement)
          return () => {
            unbind()
            release()
          }
        },
        state: (_, __, props) => ({ type: (props as ListboxPartProps).type }),
      }),
      columnLabel: slot({
        props: {
          type: /* @__PURE__ */ opt.enum(['hour', 'minute', 'second', 'dayPeriod'] as const, {
            doc: 'The column the label names.',
          }),
        },
        present: (state, options, props) =>
          getTimePickerColumns(state, options).includes(
            (props as ListboxPartProps).type as TimePickerColumnType,
          ),
        instant: true,
        attrs: {
          'aria-hidden': 'true',
          'data-type': (_, __, props) => (props as ListboxPartProps).type,
        },
        state: (_, __, props) => ({ type: (props as ListboxPartProps).type }),
      }),
      option: slot({
        props: {
          key: /* @__PURE__ */ opt.value<string>({ internal: true }),
          option: /* @__PURE__ */ opt.value<TimePickerOptionView>({
            internal: true,
            doc: 'The option to render, from the List or Column children function.',
          }),
        },
        attrs: {
          role: 'option',
          'aria-selected': (_, __, props) =>
            String(Boolean((props as { option?: TimePickerOptionView }).option?.selected)),
          'aria-disabled': (state, options, props) =>
            (props as { option?: TimePickerOptionView }).option?.unavailable ||
            isPickerDisabled(state, options)
              ? 'true'
              : undefined,
          'aria-label': (_, __, props) => (props as { option?: TimePickerOptionView }).option?.name,
          tabindex: (_, __, props) =>
            (props as { option?: TimePickerOptionView }).option?.highlighted ? '0' : '-1',
          'data-value': (_, __, props) => (props as { option?: TimePickerOptionView }).option?.key,
          'data-selected': (_, __, props) =>
            flag((props as { option?: TimePickerOptionView }).option?.selected),
          'data-highlighted': (_, __, props) =>
            flag((props as { option?: TimePickerOptionView }).option?.highlighted),
          'data-unavailable': (_, __, props) =>
            flag((props as { option?: TimePickerOptionView }).option?.unavailable),
        },
        on: {
          click(event, { api, props }) {
            const option = (props as { option?: TimePickerOptionView }).option
            if (option) (api as TimePickerApi).pickOption(option, event)
          },
        },
        state: (state, options, props) => {
          const option = (props as { option?: TimePickerOptionView }).option
          return {
            selected: Boolean(option?.selected),
            highlighted: Boolean(option?.highlighted),
            unavailable: Boolean(option?.unavailable),
            disabled: isPickerDisabled(state, options),
          }
        },
      }),
    }),
  })
}

const propsOf = (props: unknown): TimePickerListboxProps => {
  const { step, hideUnavailable } = props as TimePickerListboxProps
  return { step, hideUnavailable }
}

/** Scrolls a listbox's tab stop to its middle as it mounts (the popup opening), not the page. */
function revealOnMount(el: HTMLElement) {
  const frame = new Frame()
  frame.request(() => revealOption(el, tabStopIn(el), true))
  return () => frame.cancel()
}

/** The tags of the parts a time picker renders itself (`scripts/ui/gen-parts.ts`). */
export const timePickerPartTags = {
  preset: 'button',
  list: 'div',
  option: 'div',
  columns: 'div',
  column: 'div',
  columnLabel: 'div',
} as const

/** The tags of a time range picker's own parts. */
export const timeRangePickerPartTags = { ...rangePickerTags, ...timePickerPartTags } as const
