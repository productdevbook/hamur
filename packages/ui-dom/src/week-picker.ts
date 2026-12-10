import { weekPickerTreeOf } from './date-tree'
import {
  REASONS,
  getWeekOfValue,
  getWeekPickerLabels,
  getWeekPickerOpenMonth,
  getWeekPickerValueText,
  isWeekCalendarValueEqual,
  resolveDatePickerPick,
  resolveWeekCalendarRule,
  snapWeekValue,
  styleToString,
  getWeekCalendarFieldValue,
  createChangeEventDetails,
} from '@hamur/ui-core'
import type {
  DateString,
  MonthString,
  Week,
  WeekPickerLabels,
  WeekRule,
  WeekRuleName,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, FieldState } from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { getTodayDate } from './calendar'
import { WeekFormReset, getWeekCalendarHiddenInput } from './weekCalendar'
import {
  WeekPickerTriggerNameCheck,
  getWeekPickerInitialFocus,
  getWeekPickerPopupProps,
  getWeekPickerTriggerProps,
} from './weekPicker'
import type { PickerPopover } from './picker-primitive'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * WeekPicker as a primitive (01 · The primitive): a Trigger that shows the chosen week and opens a
 * popup with a WeekCalendar. The Root renders no element: the renderer keeps the Popover's Root
 * around it, which owns the open state; the picker reads it as the internal `open` and `popover`
 * options. The Trigger, which is the Field's control, is the Popover's, with
 * `getWeekPickerTriggerAttrs`; the Calendar is a WeekCalendar Root with `getWeekPickerCalendarProps`.
 */

/** What an instance keeps across a rebuilt api. */
export interface WeekPickerBox {
  initial?: { value: DateString | null; visibleMonth: MonthString | null } | undefined
  today?: { zone: string | undefined; date: DateString } | undefined
  trigger: HTMLElement | null
  nameCheck?: WeekPickerTriggerNameCheck | undefined
  memo: Map<string, { key: unknown[]; value: unknown }>
}

/** The state as the attributes read it. */
export interface WeekPickerState {
  readonly value: unknown
  /** The visible month an uncontrolled picker moved to; `undefined` before any move. */
  readonly pageMonth: MonthString | null | undefined
  /** The Field label's id, which names the Trigger with the Trigger's own text. */
  readonly labelledBy: string | undefined
  readonly hydrated: boolean
  readonly box: WeekPickerBox
  readonly field: FieldState
}

/** The resolved options. */
export interface WeekPickerOptions {
  readonly value?: unknown
  readonly defaultValue?: unknown
  readonly onValueChange?: ((value: DateString | null, details: any) => void) | undefined
  readonly open: boolean
  readonly popover?: PickerPopover | undefined
  readonly closeOnSelect: boolean
  readonly min?: DateString | undefined
  readonly max?: DateString | undefined
  readonly isWeekDisabled?: ((week: Week) => boolean) | undefined
  readonly isWeekUnavailable?: ((week: Week) => boolean) | undefined
  readonly locale: string
  readonly weekRule: WeekRuleName
  readonly firstDayOfWeek?: number | undefined
  readonly minimalDays?: number | undefined
  readonly visibleMonth?: string | null | undefined
  readonly defaultVisibleMonth?: string | undefined
  readonly onVisibleMonthChange?: ((month: MonthString, details: any) => void) | undefined
  readonly fixedWeeks: boolean
  readonly today?: DateString | undefined
  readonly timeZone?: string | undefined
  readonly highlightedWeek?: DateString | null | undefined
  readonly onHighlightChange?: ((start: DateString | null) => void) | undefined
  readonly labels?: Partial<WeekPickerLabels> | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly name?: string | undefined
  readonly form?: string | undefined
}

/** The api of an instance. */
export interface WeekPickerApi {
  /** A week chosen in the popup: set, then closed as `closeOnSelect` says. */
  pick(value: DateString | null, details: any): void
  setVisibleMonth(month: MonthString, details: any): boolean
  /**
   * An open request around the author's handler: a disabled or read-only picker opens no popup
   * (canceled, `notify` not called), opening shows the value's month, and closing by a focus move
   * or an outside press touches the Field.
   */
  openChange(
    open: boolean,
    details: { reason: string; event?: Event; cancel(): void; readonly isCanceled: boolean },
    notify?: ((open: boolean, details: any) => void) | undefined,
  ): void
  /** The Trigger's element: the Field's control, the popup's final focus. */
  setTrigger(element: HTMLElement | null): void
  /** The Trigger took focus. */
  triggerFocus(): void
  /** The Trigger lost focus to `related`: outside the popup, the Field is touched. */
  triggerBlur(related: Element | null): void
  /** The Popup's `popup` element lost focus to `related`, outside it and the Trigger: touched. */
  popupBlur(popup: Element, related: Element | null): void
  setLabelledBy(id: string | undefined): void
  /** The form reset: an uncontrolled picker returns to its default value. */
  resetValue(): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

/** What a renderer shows and passes: the value, its week, the rule, the texts, the open state. */
export interface WeekPickerModel {
  value: DateString | null
  week: Week | null
  rule: WeekRule
  open: boolean
  disabled: boolean
  readOnly: boolean
  today: DateString | null
  visibleMonth: MonthString | null
  locale: string
  labels: WeekPickerLabels
}

const flag = (value: unknown) => (value ? '' : undefined)

const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as WeekPickerState,
    instance.options as unknown as WeekPickerOptions,
  ] as const

const apiOf = (instance: AnyInstance) => instance.api as unknown as WeekPickerApi

function remember<T>(box: WeekPickerBox, name: string, key: unknown[], make: () => T): T {
  const last = box.memo.get(name)
  if (last && last.key.length === key.length && last.key.every((v, i) => Object.is(v, key[i]))) {
    return last.value as T
  }
  const value = make()
  box.memo.set(name, { key, value })
  return value
}

const isDisabled = (state: WeekPickerState, options: WeekPickerOptions) =>
  Boolean(state.field.disabled || options.disabled)

const ruleOf = (box: WeekPickerBox, options: WeekPickerOptions) =>
  remember(
    box,
    'rule',
    [options.locale, options.weekRule, options.firstDayOfWeek, options.minimalDays],
    () =>
      resolveWeekCalendarRule({
        locale: options.locale,
        weekRule: options.weekRule,
        firstDayOfWeek: options.firstDayOfWeek,
        minimalDays: options.minimalDays,
      }),
  )

const snappedOf = (state: WeekPickerState, options: WeekPickerOptions) =>
  snapWeekValue(state.value, ruleOf(state.box, options))

function initialOf(state: WeekPickerState, options: WeekPickerOptions) {
  const { box } = state
  box.initial ??= {
    value: (options.defaultValue ?? null) as DateString | null,
    visibleMonth: ((options.defaultVisibleMonth ? options.defaultVisibleMonth.slice(0, 7) : null) ??
      getWeekPickerOpenMonth(
        options.value ?? options.defaultValue,
        ruleOf(box, options),
        options.today,
      )) as MonthString | null,
  }
  return box.initial
}

const visibleMonthOf = (state: WeekPickerState, options: WeekPickerOptions) =>
  (options.visibleMonth !== undefined
    ? (options.visibleMonth?.slice(0, 7) ?? null)
    : state.pageMonth !== undefined
      ? state.pageMonth
      : initialOf(state, options).visibleMonth) as MonthString | null

function todayOf(state: WeekPickerState, options: WeekPickerOptions) {
  if (options.today != null) return options.today
  if (!state.hydrated) return null
  const { box } = state
  if (!box.today || box.today.zone !== options.timeZone) {
    box.today = { zone: options.timeZone, date: getTodayDate(options.timeZone) }
  }
  return box.today.date
}

/** The picker's model, the same object while what it reads holds. */
export function weekPickerModel(state: unknown, options: unknown): WeekPickerModel {
  const view = state as WeekPickerState
  const opts = options as WeekPickerOptions
  const { box } = view
  const rule = ruleOf(box, opts)
  const value = snappedOf(view, opts)
  const disabled = isDisabled(view, opts)
  const today = todayOf(view, opts)
  const visibleMonth = visibleMonthOf(view, opts)
  return remember(
    box,
    'model',
    [
      value,
      rule,
      opts.open,
      disabled,
      opts.readOnly,
      today,
      visibleMonth,
      opts.locale,
      opts.labels,
    ],
    () => ({
      value,
      week: getWeekOfValue(value, rule),
      rule,
      open: opts.open,
      disabled,
      readOnly: opts.readOnly,
      today,
      visibleMonth,
      locale: opts.locale,
      labels: getWeekPickerLabels(opts.labels),
    }),
  )
}

/** The text of a Value without children: the week, else the placeholder. */
export function getWeekPickerValueLabel(model: WeekPickerModel, placeholder?: unknown) {
  return model.week
    ? getWeekPickerValueText(model.locale, model.week, model.labels)
    : (placeholder ?? model.labels.placeholder)
}

/** The hidden input's attributes (`getWeekCalendarHiddenInput`). */
function hiddenInputOf(state: WeekPickerState, options: WeekPickerOptions) {
  return getWeekCalendarHiddenInput({
    value: state.value,
    rule: ruleOf(state.box, options),
    name: state.field.name ?? options.name,
    id: state.field.id,
    required: options.required,
    min: options.min,
    max: options.max,
  })
}

interface NameProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

/**
 * The Popover Trigger's extra props: its id (the Field's control id), the label and itself as its
 * name unless the author names it, the Field's state attributes, `data-placeholder` while empty,
 * `aria-disabled` while read only, and disabled with the picker or its own `disabled`.
 */
export function getWeekPickerTriggerAttrs(
  instance: AnyInstance,
  props: NameProps & { disabled?: boolean | undefined },
  view: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const state = view[0] as WeekPickerState
  const options = view[1] as WeekPickerOptions
  const { field } = state
  const model = weekPickerModel(state, options)
  return remember(
    state.box,
    'trigger',
    [field, state.labelledBy, model, props['aria-label'], props['aria-labelledby'], props.disabled],
    () => ({
      'data-disabled': flag(field.disabled),
      'data-touched': flag(field.touched),
      'data-dirty': flag(field.dirty),
      'data-valid': flag(field.valid === true),
      'data-invalid': flag(field.valid === false),
      'data-filled': flag(field.filled),
      'data-focused': flag(field.focused),
      ...getWeekPickerTriggerProps({
        id: field.id,
        fieldLabelId: state.labelledBy,
        ariaLabel: props['aria-label'],
        ariaLabelledBy: props['aria-labelledby'],
      }),
      'data-placeholder': model.value == null ? '' : undefined,
      'aria-disabled': model.readOnly || undefined,
      disabled: model.disabled || props.disabled,
    }),
  )
}

/** The Popover Popup's extra props: its name, the first focus (the tab stop row), the final one. */
export function getWeekPickerPopupAttrs(
  instance: AnyInstance,
  props: NameProps & { initialFocus?: unknown; finalFocus?: unknown },
  view: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const state = view[0] as WeekPickerState
  const options = view[1] as WeekPickerOptions
  const model = weekPickerModel(state, options)
  return remember(
    state.box,
    'popup',
    [model, props['aria-label'], props['aria-labelledby'], props.initialFocus, props.finalFocus],
    () => ({
      ...getWeekPickerPopupProps({
        label: model.labels.popup,
        ariaLabel: props['aria-label'],
        ariaLabelledBy: props['aria-labelledby'],
      }),
      initialFocus:
        props.initialFocus === undefined
          ? () => getWeekPickerInitialFocus(viewOf(instance)[1].popover?.getPopup() ?? null) ?? true
          : props.initialFocus,
      finalFocus:
        props.finalFocus === undefined
          ? () => viewOf(instance)[0].box.trigger ?? true
          : props.finalFocus,
    }),
  )
}

/** The Close's name: the `close` label unless the author names it. */
export const getWeekPickerCloseLabel = (model: WeekPickerModel, props: NameProps) =>
  props['aria-label'] != null || props['aria-labelledby'] != null ? undefined : model.labels.close

/**
 * The options of the WeekCalendar Root that is the Calendar: the picker's value (a pick sets it and
 * closes the popup), its visible month, limits, rule and texts; named by the `popup` label unless
 * `named`.
 */
export function getWeekPickerCalendarProps(
  instance: AnyInstance,
  named: boolean,
  view: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const state = view[0] as WeekPickerState
  const options = view[1] as WeekPickerOptions
  const model = weekPickerModel(state, options)
  return remember(
    state.box,
    `calendar ${named}`,
    [
      model,
      options.min,
      options.max,
      options.isWeekDisabled,
      options.isWeekUnavailable,
      options.weekRule,
      options.firstDayOfWeek,
      options.minimalDays,
      options.fixedWeeks,
      options.timeZone,
      options.highlightedWeek,
      options.onHighlightChange,
      options.labels,
    ],
    () => {
      const api = apiOf(instance)
      return {
        'aria-label': named ? undefined : model.labels.popup,
        value: model.value,
        onValueChange: (next: DateString | null, details: unknown) => api.pick(next, details),
        min: options.min,
        max: options.max,
        isWeekDisabled: options.isWeekDisabled,
        isWeekUnavailable: options.isWeekUnavailable,
        locale: options.locale,
        weekRule: options.weekRule,
        firstDayOfWeek: options.firstDayOfWeek,
        minimalDays: options.minimalDays,
        visibleMonth: model.visibleMonth,
        onVisibleMonthChange: (month: MonthString, details: unknown) =>
          api.setVisibleMonth(month, details),
        fixedWeeks: options.fixedWeeks,
        today: model.today ?? undefined,
        timeZone: options.timeZone,
        highlightedWeek: options.highlightedWeek,
        onHighlightChange: options.onHighlightChange,
        labels: options.labels,
        disabled: model.disabled,
        readOnly: model.readOnly,
      }
    },
  )
}

function touch(instance: AnyInstance) {
  const field = apiOf(instance).fieldScope() as FieldLike | undefined
  field?.setTouched(true)
  field?.setFocused(false)
  if (field?.validationMode === 'onBlur') {
    void field.validation.commit(snappedOf(...viewOf(instance)))
  }
}

/** The Root's Field side for the picker: the Trigger is the Field's control. */
function fieldKind(instance: AnyInstance): GroupFieldKind {
  const value = () => snappedOf(...viewOf(instance))
  const rule = () => ruleOf(viewOf(instance)[0].box, viewOf(instance)[1])
  return {
    value,
    registration: (_, __, disabled) => ({ enabled: !disabled, name: viewOf(instance)[1].name }),
    formValue: () => getWeekCalendarFieldValue(viewOf(instance)[0].value, rule()),
    filled: () => value() != null,
    dirty: (_, initial) => !isWeekCalendarValueEqual(viewOf(instance)[0].value, initial, rule()),
    fillsOnMount: true,
    clearsControlId: true,
    errorsName: (_, field) => field.name ?? viewOf(instance)[1].name,
    control: () => viewOf(instance)[0].box.trigger,
  }
}

/**
 * The picker's side of its Field (`GroupFieldLink`): the Trigger is the Field's control,
 * registered under the picker's id with the week's first day as the form value; the Field label
 * names no control (`for`), and the Trigger is named by the label and its own text.
 */
export class WeekPickerFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, fieldKind(instance))
  }

  override write(input: GroupFieldInput) {
    super.write(input)
    apiOf(this.instance).setLabelledBy(input.labelable.labelId)
  }
}

const namedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInput as Record<string, unknown>,
)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const weekPickerTags = {
  value: 'span',
  hiddenInput: 'input',
} as const

/**
 * WeekPicker as a primitive. The renderer renders no element for the Root: it keeps the Popover's
 * Root around it, passes the Popover's open state as `open` and its store as `popover`, runs
 * `api.openChange` around the author's `onOpenChange`, and renders `hiddenInput` after the Root's
 * children.
 */
export const weekPickerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'week-picker',
  options: /* @__PURE__ */ defineOptions({
    value: /* @__PURE__ */ opt.value<DateString | null>({
      controlled: true,
      default: null,
      doc: 'The selected week, as any date in it; `null` for none.',
    }),
    /** The Popover's open state. */
    open: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
    /** The Popover around the picker. */
    popover: /* @__PURE__ */ opt.value<PickerPopover | undefined>({ internal: true }),
    closeOnSelect: /* @__PURE__ */ opt.boolean({
      default: true,
      doc: 'Whether choosing a week closes the popup.',
    }),
    min: /* @__PURE__ */ opt.string({ doc: 'The earliest date a chosen week can start on.' }),
    max: /* @__PURE__ */ opt.string({ doc: 'The latest date a chosen week can start on.' }),
    isWeekDisabled: /* @__PURE__ */ opt.callback<(week: Week) => boolean>({
      doc: 'Whether a week is disabled.',
    }),
    isWeekUnavailable: /* @__PURE__ */ opt.callback<(week: Week) => boolean>({
      doc: 'Whether a week can be focused but not chosen.',
    }),
    locale: /* @__PURE__ */ opt.string({
      default: 'en-US',
      doc: 'The BCP 47 locale of the names, digits and week rule.',
    }),
    weekRule: /* @__PURE__ */ opt.enum(['locale', 'iso'] as const, {
      default: 'locale',
      doc: "The week numbering: the locale's, or ISO 8601.",
    }),
    firstDayOfWeek: /* @__PURE__ */ opt.number({
      doc: 'The first day of the week, 0 (Sunday) to 6 (Saturday).',
    }),
    minimalDays: /* @__PURE__ */ opt.number({
      doc: 'The days of a new year the first week must hold, 1 to 7.',
    }),
    visibleMonth: /* @__PURE__ */ opt.value<string | null | undefined>({
      doc: 'The month the popup shows. Use when controlled.',
    }),
    defaultVisibleMonth: /* @__PURE__ */ opt.string({
      doc: 'The month the popup shows when initially rendered.',
    }),
    onVisibleMonthChange: /* @__PURE__ */ opt.callback<
      (month: MonthString, details: ReturnType<typeof createChangeEventDetails>) => void
    >({ doc: 'Event handler called when the month the popup shows changes.' }),
    fixedWeeks: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether every month shows six weeks.',
    }),
    today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
    timeZone: /* @__PURE__ */ opt.string({
      doc: 'The time zone that decides what today is, when `today` is not given.',
    }),
    highlightedWeek: /* @__PURE__ */ opt.value<DateString | null | undefined>({
      doc: 'The week that holds focus in the popup, as any date in it.',
    }),
    onHighlightChange: /* @__PURE__ */ opt.callback<(start: DateString | null) => void>({
      doc: 'Event handler called when the focused week changes.',
    }),
    labels: /* @__PURE__ */ opt.value<Partial<WeekPickerLabels> | undefined>({
      doc: 'The texts the picker adds.',
    }),
    disabled: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the component should ignore user interaction.',
    }),
    readOnly: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the user should be unable to change the week.',
    }),
    required: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the user must choose a week before submitting a form.',
    }),
    name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
    form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  }),
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'trigger',
      value: (state: WeekPickerState, options: WeekPickerOptions) => snappedOf(state, options),
      disabled: isDisabled,
      input: 'hiddenInput',
    }),
  ],
  state: () => ({
    pageMonth: undefined as MonthString | null | undefined,
    labelledBy: undefined as string | undefined,
    hydrated: false,
    box: { trigger: null, memo: new Map() } as WeekPickerBox,
  }),
  client: () => ({ hydrated: true }),
  api: (context): Omit<WeekPickerApi, 'fieldScope'> => {
    const { instance } = context
    const options = () => viewOf(instance)[1]
    const box = (context.state as unknown as WeekPickerState).box
    initialOf(...viewOf(instance))
    const setValue = (next: DateString | null, details: any) =>
      context.change('value', next as never, {
        reason: details.reason,
        event: details.event,
        shared: details,
      })
    const setVisibleMonth = (month: MonthString, details: any) => {
      options().onVisibleMonthChange?.(month, details)
      if (details.isCanceled) return false
      context.set('pageMonth' as never, month as never)
      return true
    }
    context.own(() => box.nameCheck?.dispose())
    return {
      pick(next, details) {
        const result = resolveDatePickerPick(
          'single',
          snappedOf(...viewOf(instance)),
          next,
          options().closeOnSelect,
        )
        if (result.changed && !setValue(result.value as DateString | null, details)) return
        if (result.close) {
          options().popover?.setOpen(
            false,
            createChangeEventDetails(REASONS.itemPress, details.event),
          )
        }
      },
      setVisibleMonth,
      openChange(open, details, notify) {
        const [state, opts] = viewOf(instance)
        if (open && (opts.readOnly || isDisabled(state, opts))) {
          details.cancel()
          return
        }
        if (open) {
          const month = getWeekPickerOpenMonth(
            snappedOf(state, opts),
            ruleOf(box, opts),
            todayOf(state, opts),
          )
          if (month && month !== visibleMonthOf(state, opts)) {
            setVisibleMonth(month, createChangeEventDetails(REASONS.none, details.event))
          }
        }
        notify?.(open, details)
        if (
          !details.isCanceled &&
          !open &&
          (details.reason === 'focus-out' || details.reason === 'outside-press')
        ) {
          touch(instance)
        }
      },
      setTrigger(element) {
        box.trigger = element
        if (element) {
          box.nameCheck ??= new WeekPickerTriggerNameCheck()
          box.nameCheck.check(element)
        }
      },
      triggerFocus() {
        ;(apiOf(instance).fieldScope() as FieldLike | undefined)?.setFocused(true)
      },
      triggerBlur(related) {
        const popup = options().popover?.getPopup() ?? null
        if (!related || !contains(popup, related)) touch(instance)
      },
      popupBlur(popup, related) {
        if (related && !contains(popup, related) && !contains(box.trigger, related)) {
          touch(instance)
        }
      },
      setLabelledBy(id) {
        context.set('labelledBy' as never, id as never)
      },
      resetValue() {
        if (options().value === undefined) {
          context.set('value' as never, initialOf(...viewOf(instance)).value as never)
        }
      },
    }
  },
  slots: (slot) => ({
    // The Popover's Trigger, which `getWeekPickerTriggerAttrs` completes; `fieldControl`'s control.
    trigger: slot({ present: () => false }),
    value: slot({
      props: {
        placeholder: /* @__PURE__ */ opt.value<unknown>({
          doc: 'What the value shows while no week is chosen.',
        }),
      },
      attrs: {
        'data-placeholder': (state, options) => flag(weekPickerModel(state, options).value == null),
      },
      state: (state, options) => ({
        placeholder: weekPickerModel(state, options).value == null,
      }),
    }),
    hiddenInput: slot({
      attrs: {
        id: (state, options) =>
          hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input.id,
        name: (state, options) =>
          hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input
            .name,
        form: (_, options) => (options as WeekPickerOptions).form,
        type: 'date',
        value: (state, options) =>
          hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input
            .value,
        min: (state, options) =>
          hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input
            .min,
        max: (state, options) =>
          hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input
            .max,
        disabled: (state, options) =>
          flag(isDisabled(state as unknown as WeekPickerState, options as WeekPickerOptions)),
        required: (state, options) =>
          flag(
            hiddenInputOf(state as unknown as WeekPickerState, options as WeekPickerOptions).input
              .required,
          ),
        readonly: (_, options) => flag((options as WeekPickerOptions).readOnly),
        style: (state, options) =>
          ((state as WeekPickerState).field.name ?? (options as WeekPickerOptions).name)
            ? namedInputStyle
            : pinnedInputStyle,
        tabindex: '-1',
        'aria-hidden': 'true',
      },
      on: {
        focus(_, { state }) {
          ;(state as WeekPickerState).box.trigger?.focus()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => {
        const reset = new WeekFormReset(() => (part.api as WeekPickerApi).resetValue())
        reset.sync(el as HTMLInputElement)
        const stop = part.watchProps?.(() => reset.sync(el as HTMLInputElement))
        return () => {
          stop?.()
          reset.dispose()
        }
      },
    }),
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const weekPickerSamples = {
  value: ['2026-11-11', null],
  defaultValue: [undefined, '2026-12-30'],
  name: [undefined, 'week'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const weekPickerTree = /* @__PURE__ */ weekPickerTreeOf()
