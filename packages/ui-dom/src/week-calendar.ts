import { weekCalendarTreeOf } from './date-tree'
import {
  REASONS,
  WEEK_CALENDAR_WARNINGS,
  formatDayNumber,
  getCalendarGridAriaProps,
  getCalendarHeaderCellAriaProps,
  getCalendarHeading,
  getWeekCalendarFieldValue,
  getWeekCalendarGrid,
  getWeekCalendarInitialMonth,
  getWeekCellAriaProps,
  getWeekCellPartState,
  getWeekCellState,
  getWeekNumberAriaProps,
  getWeekNumberHeaderAriaProps,
  getWeekRowAriaProps,
  getWeekRowPartState,
  getWeekRowState,
  getWeekStart,
  getWeekdayName,
  isWeekCalendarValueEqual,
  parseDate,
  resolveWeekCalendarRule,
  snapWeekValue,
  styleToString,
} from '@hamur/ui-core'
import type {
  DateString,
  MonthString,
  Props,
  Week,
  WeekCalendarChangeReason,
  WeekCalendarGrid,
  WeekCalendarLabels,
  WeekCalendarModel,
  WeekCellPartState,
  WeekRowPartState,
  WeekRowState,
  WeekRuleName,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  names,
  opt,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, FieldState, PartContext } from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  CalendarNameCheck,
  createCalendarChangeDetails,
  getTodayDate,
  runCalendarChange,
} from './calendar'
import {
  WeekCalendarController,
  WeekFormReset,
  checkWeekCalendarRow,
  getWeekCalendarHiddenInput,
} from './weekCalendar'
import type { WeekCalendarControllerParams, WeekCalendarMonthChangeReason } from './weekCalendar'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'

/**
 * WeekCalendar as a primitive (01 · The primitive): a month grid whose rows are weeks, one chosen
 * at a time. `WeekCalendarController` is the runtime (the selection, the keys, the roving focus
 * and the status text); each instance keeps one in its state's `box`, made by the first
 * evaluation (the server's too, which only reads its model). The grid's sections are the calendar
 * primitive's slot names (`gridHeader`, `gridBody`, `gridRow`), so a renderer shares those parts.
 */

/** What an instance keeps across a rebuilt api: the controller, its params and its callbacks. */
export interface WeekCalendarBox {
  controller?: WeekCalendarController | undefined
  params?: WeekCalendarControllerParams | undefined
  key?: unknown[] | undefined
  /** The value and the visible month the root started with: the form reset's value, the page. */
  initial?: { value: DateString | null; visibleMonth: MonthString | null } | undefined
  today?: { zone: string | undefined; date: DateString } | undefined
  root?: HTMLElement | null | undefined
  commit?:
    | ((
        value: DateString | null,
        week: Week | null,
        reason: WeekCalendarChangeReason,
        event: Event,
      ) => boolean)
    | undefined
  setVisibleMonth?:
    | ((month: MonthString, reason: WeekCalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  highlight?: ((start: DateString | null) => void) | undefined
  reset?: (() => void) | undefined
}

/** The state as the attributes read it. */
export interface WeekCalendarState {
  readonly value: unknown
  /** The visible month an uncontrolled root moved to; `undefined` before any move. */
  readonly pageMonth: string | null | undefined
  /** Raised each time the controller's interaction state changes. */
  readonly revision: number
  readonly hydrated: boolean
  readonly box: WeekCalendarBox
  readonly field: FieldState
}

/** The resolved options. */
export interface WeekCalendarOptions {
  readonly value?: unknown
  readonly defaultValue?: unknown
  readonly min?: DateString | undefined
  readonly max?: DateString | undefined
  readonly isWeekDisabled?: ((week: Week) => boolean) | undefined
  readonly isWeekUnavailable?: ((week: Week) => boolean) | undefined
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly locale: string
  readonly weekRule: WeekRuleName
  readonly firstDayOfWeek?: number | undefined
  readonly minimalDays?: number | undefined
  readonly visibleMonth?: string | null | undefined
  readonly defaultVisibleMonth?: string | undefined
  readonly onVisibleMonthChange?: ((month: MonthString, details: unknown) => void) | undefined
  readonly fixedWeeks: boolean
  readonly today?: DateString | undefined
  readonly timeZone?: string | undefined
  readonly highlightedWeek?: DateString | null | undefined
  readonly onHighlightChange?: ((start: DateString | null) => void) | undefined
  readonly disallowEmptySelection: boolean
  readonly labels?: Partial<WeekCalendarLabels> | undefined
  readonly direction: 'ltr' | 'rtl'
}

/** The api of an instance. */
export interface WeekCalendarApi {
  readonly controller: WeekCalendarController
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const flag = (value: unknown) => (value ? '' : undefined)
const aria = (value: unknown) =>
  value === undefined || value === null || value === false ? undefined : String(value)

const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as WeekCalendarState,
    instance.options as unknown as WeekCalendarOptions,
  ] as const

const isDisabled = (state: WeekCalendarState, options: WeekCalendarOptions) =>
  Boolean(state.field.disabled || options.disabled)

const ruleOf = (options: WeekCalendarOptions) =>
  resolveWeekCalendarRule({
    locale: options.locale,
    weekRule: options.weekRule,
    firstDayOfWeek: options.firstDayOfWeek,
    minimalDays: options.minimalDays,
  })

/** The value and the visible month the root started with, read once from its first options. */
function initialOf(options: WeekCalendarOptions, box: WeekCalendarBox) {
  box.initial ??= {
    value: (options.defaultValue ?? null) as DateString | null,
    visibleMonth: getWeekCalendarInitialMonth(
      options.value ?? options.defaultValue,
      ruleOf(options),
      options.defaultVisibleMonth,
    ),
  }
  return box.initial
}

const visibleMonthOf = (state: WeekCalendarState, options: WeekCalendarOptions) =>
  options.visibleMonth !== undefined
    ? options.visibleMonth
    : state.pageMonth !== undefined
      ? state.pageMonth
      : initialOf(options, state.box).visibleMonth

function todayOf(state: WeekCalendarState, options: WeekCalendarOptions) {
  if (options.today != null) return options.today
  if (!state.hydrated) return null
  const { box } = state
  if (!box.today || box.today.zone !== options.timeZone) {
    box.today = { zone: options.timeZone, date: getTodayDate(options.timeZone) }
  }
  return box.today.date
}

/** The controller's params, the same object while what they read holds. */
function paramsOf(state: WeekCalendarState, options: WeekCalendarOptions) {
  const { box } = state
  const value = state.value ?? null
  const visibleMonth = visibleMonthOf(state, options)
  const today = todayOf(state, options)
  const disabled = isDisabled(state, options)
  const key = [
    state.revision,
    value,
    visibleMonth,
    today,
    disabled,
    options.readOnly,
    options.min,
    options.max,
    options.isWeekDisabled,
    options.isWeekUnavailable,
    options.locale,
    options.weekRule,
    options.firstDayOfWeek,
    options.minimalDays,
    options.fixedWeeks,
    options.direction,
    options.disallowEmptySelection,
    options.labels,
    // Not a param: a new one makes the Root evaluate again and move the focus.
    options.highlightedWeek,
  ]
  if (box.params && box.key?.every((part, index) => Object.is(part, key[index]))) {
    return box.params
  }
  box.key = key
  box.params = {
    value,
    min: options.min,
    max: options.max,
    isWeekDisabled: options.isWeekDisabled,
    isWeekUnavailable: options.isWeekUnavailable,
    locale: options.locale,
    weekRule: options.weekRule,
    firstDayOfWeek: options.firstDayOfWeek,
    minimalDays: options.minimalDays,
    visibleMonth,
    fixedWeeks: options.fixedWeeks,
    today,
    disabled,
    readOnly: options.readOnly,
    rtl: options.direction === 'rtl',
    disallowEmptySelection: options.disallowEmptySelection,
    labels: options.labels,
    commit: (next, week, reason, event) => box.commit?.(next, week, reason, event) ?? false,
    setVisibleMonth: (month, reason, event) => box.setVisibleMonth?.(month, reason, event) ?? false,
    onHighlightChange: (start) => box.highlight?.(start),
  }
  return box.params
}

const controllerOf = (box: WeekCalendarBox) =>
  (box.controller ??= new WeekCalendarController(() => box.params!))

/** The model of the calendar (`WeekCalendarController.model()`) for the state and the options. */
export function weekCalendarModel(state: unknown, options: unknown): WeekCalendarModel {
  const view = state as WeekCalendarState
  paramsOf(view, options as WeekCalendarOptions)
  return controllerOf(view.box).model()
}

/** The weeks and weekdays of the visible month (a Grid's function child). */
export const getWeekCalendarGridData = (model: WeekCalendarModel): WeekCalendarGrid =>
  getWeekCalendarGrid(model)

/** The text of a Heading without children: the visible month. */
export const getWeekCalendarHeadingLabel = (model: WeekCalendarModel) =>
  getCalendarHeading(model.calendar)

/** The text of a HeaderCell without children: the short weekday name. */
export const getWeekCalendarWeekdayLabel = (model: WeekCalendarModel, weekday: number) =>
  getWeekdayName(model.locale, weekday, 'short')

/** The text of a Day without children: the day number in the locale's digits. */
export const getWeekCalendarDayLabel = (model: WeekCalendarModel, date: string) =>
  formatDayNumber(model.locale, parseDate(date)?.day ?? 0)

/** The text of a WeekNumber without children: the week number, `undefined` outside a Row. */
export function getWeekCalendarWeekNumberLabel(model: WeekCalendarModel, rowValue?: string) {
  return rowValue ? rowOf(model, rowValue as DateString).number : undefined
}

/** The text of the status region: what a press announces. */
export function weekCalendarStatus(state: unknown, options: unknown) {
  weekCalendarModel(state, options)
  return controllerOf((state as WeekCalendarState).box).status
}

/** The value the root holds, snapped to its week's first day. */
const snappedOf = (state: WeekCalendarState, options: WeekCalendarOptions) =>
  snapWeekValue(state.value, ruleOf(options))

/** The hidden input's attributes (`getWeekCalendarHiddenInput`). */
export function weekCalendarHiddenInput(state: unknown, options: unknown) {
  const view = state as WeekCalendarState
  const opts = options as WeekCalendarOptions
  return getWeekCalendarHiddenInput({
    value: view.value,
    rule: ruleOf(opts),
    name: view.field.name ?? opts.name,
    id: view.field.id,
    required: opts.required,
    min: opts.min,
    max: opts.max,
  })
}

const headingIdOf = (state: WeekCalendarState) =>
  state.field.id === undefined ? undefined : `${state.field.id}-heading`

const ARIA_NAMES: Record<string, string> = { tabIndex: 'tabindex' }

/** Core's ARIA props as attributes: `true` and `false` as text, `undefined` left out. */
function ariaOf(props: Props) {
  const out: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(props)) {
    out[ARIA_NAMES[name] ?? name] = value == null ? undefined : String(value)
  }
  return out
}

const rowStates = new WeakMap<WeekCalendarModel, Map<string, WeekRowState>>()

/** A row's state, the same object per model and row. */
function rowOf(model: WeekCalendarModel, start: DateString): WeekRowState {
  let rows = rowStates.get(model)
  if (!rows) rowStates.set(model, (rows = new Map()))
  let row = rows.get(start)
  if (!row) rows.set(start, (row = getWeekRowState(model, start)))
  return row
}

const FLAG_NAMES: Record<string, string> = {
  selected: 'data-selected',
  current: 'data-current',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  highlighted: 'data-highlighted',
  today: 'data-today',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
}
const ROW_FLAGS = ['selected', 'current', 'disabled', 'unavailable', 'highlighted']
const NUMBER_FLAGS = ['selected', 'current', 'disabled', 'unavailable']
const CELL_FLAGS = ['selected', 'disabled', 'unavailable', 'today', 'outsideMonth', 'weekend']

function flagsOf(state: object, keys: readonly string[]) {
  const out: Record<string, string | undefined> = {}
  for (const key of keys) out[FLAG_NAMES[key]] = flag((state as Record<string, boolean>)[key])
  return out
}

/** A Row's props: its week's first day, and the month of the Grid around it. */
interface RowProps {
  value: DateString
  gridMonth?: string | undefined
}

/** A Cell's or Day's props: the date, the Grid's month and the Row's first day around it. */
interface CellProps {
  date?: string | undefined
  gridMonth?: string | undefined
  rowValue?: string | undefined
}

function cellParts(state: unknown, options: unknown, props: CellProps) {
  const model = weekCalendarModel(state, options)
  const date = props.date as DateString
  const row = rowOf(model, (props.rowValue ?? getWeekStart(date, model.rule)) as DateString)
  return { row, cell: getWeekCellState(model, date, props.gridMonth) }
}

const INERT_ROW_STATE = {
  week: null,
  selected: false,
  current: false,
  disabled: false,
  unavailable: false,
  highlighted: false,
} as unknown as WeekRowPartState

function weekNumberState(state: unknown, options: unknown, props: { rowValue?: string }) {
  if (!props.rowValue) return INERT_ROW_STATE
  return getWeekRowPartState(rowOf(weekCalendarModel(state, options), props.rowValue as DateString))
}

/** Runs a development check of a part's props on bind and whenever what it reads changes. */
function checkProps(
  part: PartContext,
  key: (props: Record<string, unknown>) => unknown[],
  check: (props: Record<string, unknown>) => void,
) {
  if (process.env.NODE_ENV === 'production') return undefined
  let last: unknown[] | undefined
  const run = () => {
    const props = part.props as Record<string, unknown>
    const next = key(props)
    if (last?.every((value, index) => Object.is(value, next[index]))) return
    last = next
    check(props)
  }
  run()
  return part.watchProps?.(run)
}

/** The Previous (`-1`) or Next (`1`) button. */
const navSlot = (direction: -1 | 1) => {
  const isNavDisabled = (state: unknown, options: unknown) => {
    const model = weekCalendarModel(state, options)
    return (
      controllerOf((state as WeekCalendarState).box).calendar.isPageDisabled(direction) ||
      model.disabled
    )
  }
  return {
    attrs: {
      type: 'button',
      'aria-label': (state: unknown, options: unknown) => {
        const { labels } = weekCalendarModel(state, options)
        return direction === -1 ? labels.previousMonth : labels.nextMonth
      },
      'aria-disabled': (state: unknown, options: unknown) => aria(isNavDisabled(state, options)),
      'data-disabled': (state: unknown, options: unknown) => flag(isNavDisabled(state, options)),
    },
    on: {
      click(event: MouseEvent, { api, state, options }: PartContext) {
        if (isNavDisabled(state, options)) return
        ;(api as WeekCalendarApi).controller.calendar.pageBy(
          direction,
          event,
          (event.detail ?? 0) === 0 ? 'keyboard' : 'pointer',
        )
      },
    },
    state: (state: unknown, options: unknown) => ({ disabled: isNavDisabled(state, options) }),
  }
}

const plainSlot = () => ({
  props: { key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) },
})

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const namedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInput as Record<string, unknown>,
)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

/** The Root's element: the controller's, the development name check, focus and highlight moves. */
function bindRoot(el: Element, part: PartContext) {
  const state = part.state as WeekCalendarState
  const { box } = state
  const controller = (part.api as WeekCalendarApi).controller
  box.root = el as HTMLElement
  controller.setRoot(el as HTMLElement)
  const nameCheck = new CalendarNameCheck(WEEK_CALENDAR_WARNINGS.name)
  let highlighted: DateString | null | undefined
  const sync = (first: boolean) => {
    const options = part.options as WeekCalendarOptions
    weekCalendarModel(part.state, options)
    nameCheck.check(el.getAttribute('aria-labelledby') ?? el.getAttribute('aria-label'))
    // A keyboard move into another month waits for its rows to render.
    controller.flushFocus()
    if (first || options.highlightedWeek !== highlighted) {
      highlighted = options.highlightedWeek
      controller.highlightWeek(highlighted)
    }
  }
  sync(true)
  const stop = part.watchProps?.(() => sync(false))
  return () => {
    stop?.()
    nameCheck.dispose()
    if (box.root === el) {
      box.root = null
      controller.setRoot(null)
    }
  }
}

/** The Root's Field side (`GroupFieldLink`): the Root is the Field's control. */
function fieldKind(instance: AnyInstance): GroupFieldKind {
  const snapped = () => snappedOf(...viewOf(instance))
  return {
    value: snapped,
    registration: (_, __, disabled) => ({ enabled: !disabled, name: viewOf(instance)[1].name }),
    formValue: () =>
      getWeekCalendarFieldValue(viewOf(instance)[0].value, ruleOf(viewOf(instance)[1])),
    filled: () => snapped() != null,
    dirty: (_, initial) =>
      !isWeekCalendarValueEqual(viewOf(instance)[0].value, initial, ruleOf(viewOf(instance)[1])),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? viewOf(instance)[1].name,
    control: () => viewOf(instance)[0].box.root ?? null,
  }
}

/**
 * A week calendar's side of its Field (`GroupFieldLink`): the Root is the Field's control,
 * registered under its id with the week's first day as the form value; a change clears the Form's
 * errors under the Field's name, sets dirty against the initial value and filled, and validates.
 */
export class WeekCalendarFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, fieldKind(instance))
  }
}

/** The tags of the parts a renderer renders (`scripts/ui/gen-parts.ts`). */
export const weekCalendarTags = {
  root: 'div',
  prevButton: 'button',
  nextButton: 'button',
  heading: 'h2',
  grid: 'table',
  gridHeader: 'thead',
  weekNumberHeaderCell: 'th',
  headerCell: 'th',
  gridBody: 'tbody',
  gridRow: 'tr',
  row: 'tr',
  weekNumber: 'th',
  cell: 'td',
  day: 'span',
  hiddenInput: 'input',
  status: 'span',
} as const

/**
 * WeekCalendar: a month grid whose rows are weeks, one chosen at a time, as a primitive. The
 * renderer renders `status` (with `weekCalendarStatus(...)` as its text) as the Root's last child
 * and `hiddenInput` as its next sibling. A Grid gives the Rows and Cells inside it its month
 * (`gridMonth`), a Row the Cells and WeekNumber inside it its first day (`rowValue`), and a Cell
 * the Day inside it its date.
 */
export const weekCalendarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'week-calendar',
  options: /* @__PURE__ */ defineOptions({
    value: /* @__PURE__ */ opt.value<
      DateString | null,
      typeof REASONS.pointer | typeof REASONS.keyboard
    >({
      controlled: true,
      default: null,
      reasons: [REASONS.pointer, REASONS.keyboard],
      doc: 'The selected week, as any date in it; `null` for none.',
    }),
    min: /* @__PURE__ */ opt.string({ doc: 'The earliest date a chosen week can start on.' }),
    max: /* @__PURE__ */ opt.string({ doc: 'The latest date a chosen week can start on.' }),
    isWeekDisabled: /* @__PURE__ */ opt.callback<(week: Week) => boolean>({
      doc: 'Whether a week is disabled.',
    }),
    isWeekUnavailable: /* @__PURE__ */ opt.callback<(week: Week) => boolean>({
      doc: 'Whether a week can be focused but not chosen.',
    }),
    name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
    form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
    disabled: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the component should ignore user interaction.',
    }),
    readOnly: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the user should be unable to change the selection.',
    }),
    required: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the user must choose a week before submitting a form.',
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
      doc: 'The visible month. Use when controlled.',
    }),
    defaultVisibleMonth: /* @__PURE__ */ opt.string({
      doc: 'The visible month when initially rendered.',
    }),
    onVisibleMonthChange: /* @__PURE__ */ opt.callback<
      (month: MonthString, details: ReturnType<typeof createCalendarChangeDetails>) => void
    >({ doc: 'Event handler called when the visible month changes.' }),
    fixedWeeks: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether every month shows six weeks.',
    }),
    today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
    timeZone: /* @__PURE__ */ opt.string({
      doc: 'The time zone that decides what today is, when `today` is not given.',
    }),
    highlightedWeek: /* @__PURE__ */ opt.value<DateString | null | undefined>({
      doc: 'The week that holds focus, as any date in it.',
    }),
    onHighlightChange: /* @__PURE__ */ opt.callback<(start: DateString | null) => void>({
      doc: 'Event handler called when the focused week changes.',
    }),
    disallowEmptySelection: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether the selected week cannot be deselected.',
    }),
    labels: /* @__PURE__ */ opt.value<Partial<WeekCalendarLabels> | undefined>({
      doc: 'The texts the calendar adds.',
    }),
    /** The renderer's text direction: `rtl` swaps the arrow keys. */
    direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, {
      default: 'ltr',
      internal: true,
    }),
  }),
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: WeekCalendarState, options: WeekCalendarOptions) => snappedOf(state, options),
      disabled: isDisabled,
      input: 'hiddenInput',
    }),
  ],
  state: () => ({
    pageMonth: undefined as string | null | undefined,
    revision: 0,
    hydrated: false,
    box: {} as WeekCalendarBox,
  }),
  client: () => ({ hydrated: true }),
  api: (context): Omit<WeekCalendarApi, 'fieldScope'> => {
    const { instance } = context
    const box = (context.state as unknown as WeekCalendarState).box
    paramsOf(...viewOf(instance))
    const controller = controllerOf(box)
    const options = () => viewOf(instance)[1]
    initialOf(options(), box)
    box.commit = (value, week, reason, event) => {
      const details = createCalendarChangeDetails(reason, event) as ReturnType<
        typeof createCalendarChangeDetails
      > & { week: Week | null }
      details.week = week
      return context.change('value', value as never, {
        reason: details.reason as never,
        event,
        shared: details as never,
      })
    }
    box.setVisibleMonth = (month, reason, event) =>
      runCalendarChange(month, reason, event, options().onVisibleMonthChange, (next) =>
        context.set('pageMonth' as never, next as never),
      )
    box.highlight = (start) => options().onHighlightChange?.(start)
    box.reset = () => {
      if (options().value === undefined) {
        context.set('value' as never, initialOf(options(), box).value as never)
      }
    }
    controller.onUpdate = () =>
      context.set('revision' as never, (viewOf(instance)[0].revision + 1) as never)
    context.own(() => controller.dispose())
    return { controller }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // Only the author's: the Field registers the Root under its generated id.
        id: () => undefined,
        role: 'group',
        // Through the model, so the Root evaluates again when the controller updates.
        'aria-disabled': (state, options) => aria(weekCalendarModel(state, options).disabled),
        'aria-invalid': () => undefined,
        'data-disabled': (state, options) =>
          flag(isDisabled(state as unknown as WeekCalendarState, options as WeekCalendarOptions)),
        'data-readonly': (_, options) => flag((options as WeekCalendarOptions).readOnly),
        'data-required': (_, options) => flag((options as WeekCalendarOptions).required),
        'data-empty': (state, options) =>
          flag(
            snappedOf(state as unknown as WeekCalendarState, options as WeekCalendarOptions) ==
              null,
          ),
      },
      on: {
        keydown(event, { api }) {
          ;(api as WeekCalendarApi).controller.onKeyDown(event as KeyboardEvent as never)
        },
        focusin(_, { api }) {
          ;((api as WeekCalendarApi).fieldScope() as FieldLike | undefined)?.setFocused(true)
        },
        focusout(event, { el, api, state, options }) {
          if (contains(el, (event as FocusEvent).relatedTarget as Element | null)) return
          ;(api as WeekCalendarApi).controller.onBlur()
          const field = (api as WeekCalendarApi).fieldScope() as FieldLike | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') {
            void field.validation.commit(
              snappedOf(state as WeekCalendarState, options as WeekCalendarOptions),
            )
          }
        },
      },
      bind: bindRoot,
      state: (state, options) => {
        const view = state as unknown as WeekCalendarState
        const opts = options as WeekCalendarOptions
        return {
          disabled: isDisabled(view, opts),
          readOnly: opts.readOnly,
          required: opts.required,
          empty: snappedOf(view, opts) == null,
        }
      },
    }),
    prevButton: slot(navSlot(-1)),
    nextButton: slot(navSlot(1)),
    heading: slot({
      attrs: {
        id: (state) => headingIdOf(state as unknown as WeekCalendarState),
        // A polite live region, so a new month is announced.
        'aria-live': 'polite',
        'aria-atomic': 'true',
      },
    }),
    grid: slot({
      attrs: {
        grid: /* @__PURE__ */ names(
          [
            'role',
            'aria-labelledby',
            'aria-label',
            'aria-multiselectable',
            'aria-readonly',
            'aria-disabled',
          ],
          (state, options) => {
            const model = weekCalendarModel(state, options)
            return ariaOf(
              getCalendarGridAriaProps(
                model.calendar,
                headingIdOf(state as unknown as WeekCalendarState),
                getCalendarHeading(model.calendar),
              ),
            )
          },
        ),
      },
      state: (state, options) => ({
        month: getWeekCalendarGrid(weekCalendarModel(state, options)).month,
      }),
    }),
    gridHeader: slot(plainSlot()),
    gridBody: slot(plainSlot()),
    gridRow: slot(plainSlot()),
    weekNumberHeaderCell: slot({
      attrs: {
        weekNumberHeaderCell: /* @__PURE__ */ names(['scope', 'aria-label'], (state, options) =>
          ariaOf(getWeekNumberHeaderAriaProps(weekCalendarModel(state, options).labels)),
        ),
      },
    }),
    headerCell: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        weekday: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The weekday of the column: 0 is Sunday, 6 is Saturday.',
        }),
      },
      attrs: {
        headerCell: /* @__PURE__ */ names(
          ['scope', 'abbr', 'aria-label'],
          (state, options, props) =>
            ariaOf(
              getCalendarHeaderCellAriaProps(
                weekCalendarModel(state, options).locale,
                (props as { weekday: number }).weekday,
              ),
            ),
        ),
      },
    }),
    row: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.string({
          required: true,
          doc: "The week's first day, `2026-11-08`.",
        }),
        /** The month of the Grid the Row is placed in. */
        gridMonth: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        row: /* @__PURE__ */ names(
          [
            'role',
            'tabindex',
            'aria-selected',
            'aria-disabled',
            'aria-label',
            'data-value',
            'data-week',
            'data-week-year',
            ...ROW_FLAGS.map((key) => FLAG_NAMES[key]),
          ],
          (state, options, props) => {
            const row = rowOf(weekCalendarModel(state, options), (props as RowProps).value)
            return {
              ...ariaOf(getWeekRowAriaProps(row)),
              ...flagsOf(getWeekRowPartState(row), ROW_FLAGS),
            }
          },
        ),
      },
      on: {
        click(event, { api, props }) {
          ;(api as WeekCalendarApi).controller.pressRow((props as RowProps).value, event, 'pointer')
        },
        focusin(_, { api, props }) {
          ;(api as WeekCalendarApi).controller.onRowFocus((props as RowProps).value)
        },
      },
      bind: (_, part) =>
        checkProps(
          part,
          (props) => [props.gridMonth === undefined, props.value],
          (props) => {
            if (props.gridMonth === undefined) warn(WEEK_CALENDAR_WARNINGS.rowOutsideGrid)
            checkWeekCalendarRow(weekCalendarModel(part.state, part.options), props.value)
          },
        ),
      state: (state, options, props) =>
        getWeekRowPartState(rowOf(weekCalendarModel(state, options), (props as RowProps).value)),
    }),
    weekNumber: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        /** The first day of the Row the WeekNumber is placed in. */
        rowValue: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        weekNumber: /* @__PURE__ */ names(
          ['role', 'scope', 'aria-label', ...NUMBER_FLAGS.map((key) => FLAG_NAMES[key])],
          (state, options, props) => {
            const { rowValue } = props as { rowValue?: string }
            if (!rowValue) return {}
            const row = rowOf(weekCalendarModel(state, options), rowValue as DateString)
            return {
              ...ariaOf(getWeekNumberAriaProps(row)),
              ...flagsOf(getWeekRowPartState(row), NUMBER_FLAGS),
            }
          },
        ),
      },
      bind: (_, part) =>
        checkProps(
          part,
          (props) => [props.rowValue === undefined],
          (props) => {
            if (props.rowValue === undefined) warn(WEEK_CALENDAR_WARNINGS.weekNumberOutsideRow)
          },
        ),
      state: (state, options, props) =>
        weekNumberState(state, options, props as { rowValue?: string }),
    }),
    cell: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        date: /* @__PURE__ */ opt.string({ required: true, doc: 'The date of the cell.' }),
        /** The month of the Grid the Cell is placed in. */
        gridMonth: /* @__PURE__ */ opt.string({ internal: true }),
        /** The first day of the Row the Cell is placed in. */
        rowValue: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        cell: /* @__PURE__ */ names(
          [
            'role',
            'aria-label',
            'aria-current',
            'data-value',
            ...CELL_FLAGS.map((key) => FLAG_NAMES[key]),
          ],
          (state, options, props) => {
            const { row, cell } = cellParts(state, options, props as CellProps)
            return {
              ...ariaOf(getWeekCellAriaProps(row, cell)),
              ...flagsOf(getWeekCellPartState(row, cell), CELL_FLAGS),
            }
          },
        ),
      },
      state: (state, options, props): WeekCellPartState => {
        const { row, cell } = cellParts(state, options, props as CellProps)
        return getWeekCellPartState(row, cell)
      },
    }),
    day: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        /** The date of the Cell the Day is placed in. */
        date: /* @__PURE__ */ opt.string({ internal: true }),
        /** The month of the Grid the Cell is placed in. */
        gridMonth: /* @__PURE__ */ opt.string({ internal: true }),
        /** The first day of the Row the Cell is placed in. */
        rowValue: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        day: /* @__PURE__ */ names(
          ['data-value', ...CELL_FLAGS.map((key) => FLAG_NAMES[key])],
          (state, options, props) => {
            const { row, cell } = cellParts(state, options, props as CellProps)
            return {
              'data-value': (props as CellProps).date,
              ...flagsOf(getWeekCellPartState(row, cell), CELL_FLAGS),
            }
          },
        ),
      },
      state: (state, options, props): WeekCellPartState => {
        const { row, cell } = cellParts(state, options, props as CellProps)
        return getWeekCellPartState(row, cell)
      },
    }),
    hiddenInput: slot({
      attrs: {
        id: (state, options) => weekCalendarHiddenInput(state, options).input.id,
        name: (state, options) => weekCalendarHiddenInput(state, options).input.name,
        form: (_, options) => (options as WeekCalendarOptions).form,
        type: 'date',
        value: (state, options) => weekCalendarHiddenInput(state, options).input.value,
        min: (state, options) => weekCalendarHiddenInput(state, options).input.min,
        max: (state, options) => weekCalendarHiddenInput(state, options).input.max,
        disabled: (state, options) =>
          flag(isDisabled(state as unknown as WeekCalendarState, options as WeekCalendarOptions)),
        required: (state, options) => flag(weekCalendarHiddenInput(state, options).input.required),
        readonly: (_, options) => flag((options as WeekCalendarOptions).readOnly),
        style: (state, options) =>
          ((state as WeekCalendarState).field.name ?? (options as WeekCalendarOptions).name)
            ? namedInputStyle
            : pinnedInputStyle,
        tabindex: '-1',
        'aria-hidden': 'true',
      },
      on: {
        focus(_, { state }) {
          // Moves focus to the week that holds the tab stop.
          ;(state as WeekCalendarState).box.root
            ?.querySelector<HTMLElement>(
              '[role="row"][tabindex="0"], [tabindex="0"][role="gridcell"]',
            )
            ?.focus()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => {
        const { box } = part.state as WeekCalendarState
        const reset = new WeekFormReset(() => box.reset?.())
        reset.sync(el as HTMLInputElement)
        const stop = part.watchProps?.(() => reset.sync(el as HTMLInputElement))
        return () => {
          stop?.()
          reset.dispose()
        }
      },
    }),
    status: slot({
      attrs: { role: 'status', style: statusStyle },
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const weekCalendarSamples = {
  value: ['2026-11-11', null],
  defaultValue: [undefined, '2026-12-30'],
  name: [undefined, 'week'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const weekCalendarTree = /* @__PURE__ */ weekCalendarTreeOf()
