import { calendarTreeOf } from './date-tree'
import {
  REASONS,
  formatDayNumber,
  getCalendarCellAriaProps,
  getCalendarDayCellPartState,
  getCalendarDayPartState,
  getCalendarDayState,
  getCalendarDefaultValue,
  getCalendarFieldValue,
  getCalendarGrid,
  getCalendarGridAriaProps,
  getCalendarHeaderCellAriaProps,
  getCalendarHeading,
  getCalendarHighlightedValue,
  getCalendarInitialPage,
  getCalendarMonthGrid,
  getCalendarNavLabel,
  getCalendarPage,
  getCalendarPeriodCellAriaProps,
  getCalendarPeriodCellPartState,
  getCalendarPeriodPartState,
  getCalendarPeriodState,
  getCalendarPeriodText,
  getCalendarValidationValue,
  getCalendarViewTriggerLabel,
  getCalendarYearGrid,
  getWeekdayName,
  INERT_CALENDAR_CELL_PART_STATE,
  INERT_CALENDAR_PERIOD_PART_STATE,
  isCalendarFilled,
  isCalendarValueEqual,
  isCalendarValueWithoutHandler,
  parseDate,
  styleToString,
} from '@hamur/ui-core'
import type {
  CalendarCellPartState,
  CalendarChangeReason,
  CalendarDayState,
  CalendarGrid,
  CalendarLabels,
  CalendarMode,
  CalendarModel,
  CalendarMonthGridData,
  CalendarPeriodPartState,
  CalendarPeriodState,
  CalendarUnit,
  CalendarValue,
  CalendarView,
  CalendarYearGridData,
  DateString,
  MonthString,
  Props,
  YearString,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  names,
  opt,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, FieldState, PartContext } from '@hamur/ui-core/primitive/index'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import {
  CalendarController,
  CalendarNameCheck,
  checkCalendarPart,
  createCalendarChangeDetails,
  getCalendarHiddenInputs,
  getTodayDate,
  resolveCalendarCellUnit,
  runCalendarChange,
} from './calendar'
import type { CalendarControllerParams, CalendarMonthChangeReason } from './calendar'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'

/**
 * The calendar layer Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar and
 * YearRangeCalendar share (01 · The primitive): one definition of the parts (the Root, Previous
 * and Next, the Heading, the ViewTrigger, the day, month and year grids and their rows and cells,
 * and the hidden inputs and the status region a renderer renders after the Root), their options,
 * state and attributes, made per kind by `defineCalendar`. `CalendarController` is the runtime:
 * the selection, the keys, the roving focus and the range preview. Each instance keeps one in its
 * state's `box`, made by the first evaluation (the server's too, which only reads its model).
 */

/** What an instance keeps across a rebuilt api: the controller, its params and its callbacks. */
export interface CalendarBox {
  readonly unit: CalendarUnit
  readonly range: boolean
  /** The public name the development warnings use. */
  readonly name: string
  controller?: CalendarController | undefined
  params?: CalendarControllerParams | undefined
  key?: unknown[] | undefined
  /** The value and the page the root started with: the form reset's value, the first page. */
  initial?:
    | {
        value: unknown
        visibleMonth: MonthString | null
        visibleYear: YearString | null
      }
    | undefined
  /** Today from the clock, for a time zone, once the client renders. */
  today?: { zone: string | undefined; date: DateString } | undefined
  root?: HTMLElement | null | undefined
  hidden?: HTMLInputElement | null | undefined
  commit?: ((value: CalendarValue, reason: CalendarChangeReason, event: Event) => void) | undefined
  setVisibleMonth?:
    | ((month: MonthString, reason: CalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  setVisibleYear?:
    | ((year: YearString, reason: CalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  setView?:
    | ((view: CalendarView, reason: CalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  highlight?: ((value: string | null) => void) | undefined
  reset?: (() => void) | undefined
}

/** The state as the attributes read it. */
export interface CalendarState {
  readonly value: unknown
  readonly view: CalendarView | undefined
  /** The first visible month an uncontrolled root moved to; `undefined` before any move. */
  readonly pageMonth: string | null | undefined
  /** The first visible year an uncontrolled root moved to; `undefined` before any move. */
  readonly pageYear: string | null | undefined
  /** Raised each time the controller's interaction state changes. */
  readonly revision: number
  readonly hydrated: boolean
  readonly box: CalendarBox
  readonly field: FieldState
}

/** The resolved options. */
export interface CalendarOptions {
  readonly value?: unknown
  readonly defaultValue?: unknown
  readonly multiple: boolean
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly locale: string
  readonly timeZone?: string | undefined
  readonly disallowEmptySelection: boolean
  readonly maxSelected?: number | undefined
  readonly labels?: Partial<CalendarLabels> | undefined
  readonly min?: string | undefined
  readonly max?: string | undefined
  readonly isDateUnavailable?:
    | ((date: DateString, anchor: DateString | null) => boolean)
    | undefined
  readonly isDateDisabled?: ((date: DateString) => boolean) | undefined
  readonly isMonthUnavailable?:
    | ((month: MonthString, anchor: MonthString | null) => boolean)
    | undefined
  readonly isMonthDisabled?: ((month: MonthString) => boolean) | undefined
  readonly isYearUnavailable?:
    | ((year: YearString, anchor: YearString | null) => boolean)
    | undefined
  readonly isYearDisabled?: ((year: YearString) => boolean) | undefined
  readonly firstDayOfWeek?: number | undefined
  readonly visibleMonth?: string | null | undefined
  readonly defaultVisibleMonth?: string | undefined
  readonly onVisibleMonthChange?: ((month: MonthString, details: unknown) => void) | undefined
  readonly visibleMonths: number
  readonly pageBehavior: 'visible' | 'single'
  readonly fixedWeeks: boolean
  readonly today?: string | undefined
  readonly highlightedDate?: string | null | undefined
  readonly highlightedMonth?: string | null | undefined
  readonly highlightedYear?: string | null | undefined
  readonly onHighlightChange?: ((value: string | null) => void) | undefined
  readonly view?: CalendarView | undefined
  readonly views?: readonly CalendarView[] | undefined
  readonly columns?: number | undefined
  readonly yearsPerPage?: number | undefined
  readonly visibleYear?: string | null | undefined
  readonly defaultVisibleYear?: string | undefined
  readonly onVisibleYearChange?: ((year: YearString, details: unknown) => void) | undefined
  readonly visibleYears?: number | undefined
  readonly componentName?: string | undefined
  readonly valueWithoutHandler: boolean
  readonly direction: 'ltr' | 'rtl'
}

/** The api of an instance. */
export interface CalendarApi {
  readonly controller: CalendarController
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

type CalendarMonthChangeReasonValue =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

const EMPTY_VALUES: readonly string[] = []

const flag = (value: unknown) => (value ? '' : undefined)
const aria = (value: unknown) =>
  value === undefined || value === null || value === false ? undefined : String(value)

const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as CalendarState,
    instance.options as unknown as CalendarOptions,
  ] as const

/** The mode of a kind: a range, else `multiple`'s. */
const modeOf = (state: CalendarState, options: CalendarOptions): CalendarMode =>
  state.box.range ? 'range' : options.multiple ? 'multiple' : 'single'

/** The public name of the root, for the development warnings. */
export const calendarNameOf = (state: unknown, options: unknown) =>
  (options as CalendarOptions).componentName ?? (state as CalendarState).box.name

/** Whether the calendar ignores interaction: its own `disabled` or its Field's. */
const isDisabled = (state: CalendarState, options: CalendarOptions) =>
  Boolean(state.field.disabled || options.disabled)

/** The value: an uncontrolled root without one holds its mode's empty value. */
function valueOf(state: CalendarState, options: CalendarOptions) {
  if (state.value != null || options.value !== undefined) return state.value
  return modeOf(state, options) === 'multiple' ? EMPTY_VALUES : null
}

/** The value and the page the root started with, read once from its first options. */
function initialOf(state: CalendarState, options: CalendarOptions) {
  const { box } = state
  if (!box.initial) {
    const mode = modeOf(state, options)
    const page = getCalendarInitialPage({
      unit: box.unit,
      mode,
      value: options.value ?? options.defaultValue,
      defaultVisibleMonth: options.defaultVisibleMonth,
      defaultVisibleYear: options.defaultVisibleYear,
      min: options.min,
      max: options.max,
      yearsPerPage: options.yearsPerPage,
    })
    box.initial = { value: getCalendarDefaultValue(mode, options.defaultValue), ...page }
  }
  return box.initial
}

const visibleMonthOf = (state: CalendarState, options: CalendarOptions) =>
  options.visibleMonth !== undefined
    ? options.visibleMonth
    : state.pageMonth !== undefined
      ? state.pageMonth
      : initialOf(state, options).visibleMonth

const visibleYearOf = (state: CalendarState, options: CalendarOptions) =>
  options.visibleYear !== undefined
    ? options.visibleYear
    : state.pageYear !== undefined
      ? state.pageYear
      : initialOf(state, options).visibleYear

/** Today: the `today` option, else the clock's date once the client renders. */
function todayOf(state: CalendarState, options: CalendarOptions) {
  if (options.today != null) return options.today
  if (!state.hydrated) return null
  const { box } = state
  if (!box.today || box.today.zone !== options.timeZone) {
    box.today = { zone: options.timeZone, date: getTodayDate(options.timeZone) }
  }
  return box.today.date
}

/**
 * The controller's params of the state and the options, the same object while what they read
 * holds. A new revision makes new params, so every part reads the interaction state again.
 */
function paramsOf(state: CalendarState, options: CalendarOptions) {
  const { box } = state
  const mode = modeOf(state, options)
  const value = valueOf(state, options)
  const disabled = isDisabled(state, options)
  const visibleMonth = visibleMonthOf(state, options)
  const visibleYear = visibleYearOf(state, options)
  const today = todayOf(state, options)
  const key = [
    state.revision,
    mode,
    value,
    state.view,
    visibleMonth,
    visibleYear,
    today,
    disabled,
    options.readOnly,
    options.min,
    options.max,
    options.isDateUnavailable,
    options.isDateDisabled,
    options.isMonthDisabled,
    options.isMonthUnavailable,
    options.isYearDisabled,
    options.isYearUnavailable,
    options.locale,
    options.firstDayOfWeek,
    options.visibleMonths,
    options.pageBehavior,
    options.fixedWeeks,
    options.direction,
    options.disallowEmptySelection,
    options.maxSelected,
    options.labels,
    options.views,
    options.columns,
    options.yearsPerPage,
    options.visibleYears,
    options.componentName,
    options.valueWithoutHandler,
    // Not a param: a new one makes new params, so the Root evaluates again and moves the focus.
    getCalendarHighlightedValue(options),
  ]
  if (box.params && box.key?.every((part, index) => Object.is(part, key[index]))) {
    return box.params
  }
  box.key = key
  box.params = {
    mode,
    value,
    min: options.min,
    max: options.max,
    isDateUnavailable: options.isDateUnavailable,
    isDateDisabled: options.isDateDisabled,
    locale: options.locale,
    firstDayOfWeek: options.firstDayOfWeek,
    visibleMonth,
    visibleMonths: options.visibleMonths,
    pageBehavior: options.pageBehavior,
    fixedWeeks: options.fixedWeeks,
    today,
    disabled,
    readOnly: options.readOnly,
    rtl: options.direction === 'rtl',
    disallowEmptySelection: options.disallowEmptySelection,
    maxSelected: options.maxSelected,
    labels: options.labels,
    unit: box.unit,
    view: state.view,
    views: options.views,
    columns: options.columns,
    yearsPerPage: options.yearsPerPage,
    visibleYear,
    visibleYears: options.visibleYears,
    isMonthDisabled: options.isMonthDisabled,
    isMonthUnavailable: options.isMonthUnavailable,
    isYearDisabled: options.isYearDisabled,
    isYearUnavailable: options.isYearUnavailable,
    componentName: calendarNameOf(state, options),
    valueWithoutHandler: isCalendarValueWithoutHandler({
      unit: box.unit,
      controlled: options.valueWithoutHandler,
      hasHandler: false,
      readOnly: options.readOnly,
    }),
    commit: (next, reason, event) => box.commit?.(next, reason, event),
    setVisibleMonth: (month, reason, event) => box.setVisibleMonth?.(month, reason, event) ?? false,
    setVisibleYear: (year, reason, event) => box.setVisibleYear?.(year, reason, event) ?? false,
    setView: (view, reason, event) => box.setView?.(view, reason, event) ?? false,
    onHighlightChange: (next) => box.highlight?.(next),
    onFormReset: () => box.reset?.(),
  }
  return box.params
}

const controllerOf = (box: CalendarBox) =>
  (box.controller ??= new CalendarController(() => box.params!))

/** The model of the calendar (`CalendarController.model()`) for the state and the options. */
export function calendarModel(state: unknown, options: unknown): CalendarModel {
  const view = state as CalendarState
  paramsOf(view, options as CalendarOptions)
  return controllerOf(view.box).model()
}

/** The weeks and weekdays of the visible month `offset` (a Grid's children). */
export const getCalendarGridData = (model: CalendarModel, offset = 0): CalendarGrid =>
  getCalendarGrid(model, offset)

/** The months of the visible year `offset` (a MonthGrid's children). */
export const getCalendarMonthGridData = (model: CalendarModel, offset = 0): CalendarMonthGridData =>
  getCalendarMonthGrid(model, offset)

/** The years of the page `offset` (a YearGrid's children). */
export const getCalendarYearGridData = (model: CalendarModel, offset = 0): CalendarYearGridData =>
  getCalendarYearGrid(model, offset)

/** Whether a grid of a unit renders: only while its view is shown (row 32 of the record). */
export const isCalendarViewShown = (model: CalendarModel, unit: CalendarUnit) =>
  model.view === unit && !(unit === 'month' && model.unit === 'year')

/** The text of a Heading without children: the visible page `offset`. */
export const getCalendarHeadingLabel = (model: CalendarModel, offset = 0) =>
  getCalendarHeading(model, offset)

/** The text of a HeaderCell without children: the short weekday name. */
export const getCalendarWeekdayLabel = (model: CalendarModel, weekday: number) =>
  getWeekdayName(model.locale, weekday, 'short')

/** The text of a Day without children: the day number in the locale's digits. */
export const getCalendarDayLabel = (model: CalendarModel, date: string) =>
  formatDayNumber(model.locale, parseDate(date)?.day ?? 0)

/** The text of a Month or Year without children, `null` outside a Cell of its unit. */
export const getCalendarPeriodLabel = (
  model: CalendarModel,
  cell: { unit: CalendarUnit; value: string } | undefined,
  unit: 'month' | 'year',
) => (cell?.unit === unit ? getCalendarPeriodText(model.locale, unit, cell.value) : null)

/** The text of the status region: what a range press announces. */
export function calendarStatus(state: unknown, options: unknown) {
  calendarModel(state, options)
  return controllerOf((state as CalendarState).box).status
}

/** What the renderer renders after the Root: the hidden inputs (`getCalendarHiddenInputs`). */
export function calendarHiddenInputs(state: unknown, options: unknown) {
  const view = state as CalendarState
  const opts = options as CalendarOptions
  return getCalendarHiddenInputs({
    mode: modeOf(view, opts),
    value: valueOf(view, opts),
    name: view.field.name ?? opts.name,
    id: view.field.id,
    required: opts.required,
    unit: view.box.unit,
    min: opts.min,
    max: opts.max,
  })
}

/** The value the Field validates (a month or year range validates its form value). */
function validationValueOf(state: CalendarState, options: CalendarOptions) {
  const mode = modeOf(state, options)
  const value = valueOf(state, options)
  return getCalendarValidationValue(
    mode,
    state.box.unit,
    value,
    getCalendarFieldValue(mode, value, state.box.unit),
  )
}

/** The id of the heading of the visible page `offset`, which names the grid of that offset. */
const headingIdOf = (state: CalendarState, offset: number) =>
  state.field.id === undefined ? undefined : `${state.field.id}-heading-${offset}`

/** The Cell's grid, from the renderer's context of the Grid, MonthGrid or YearGrid around it. */
interface CellProps {
  date?: string | undefined
  month?: string | undefined
  year?: string | undefined
  gridUnit?: CalendarUnit | undefined
  gridMonth?: string | undefined
}

interface CellPart {
  resolved: { unit: CalendarUnit; value: string } | null
  day?: CalendarDayState | undefined
  period?: CalendarPeriodState | undefined
}

const cellParts = new WeakMap<CalendarModel, Map<string, CellPart>>()

/** A Cell's unit, value and state (a day's or a period's), the same object per model and cell. */
function cellOf(state: unknown, options: unknown, props: CellProps): CellPart {
  const model = calendarModel(state, options)
  const resolved = resolveCalendarCellUnit(props, props.gridUnit, undefined, false)
  if (!resolved) return { resolved }
  const key = `${resolved.unit} ${resolved.value} ${props.gridMonth ?? ''}`
  let parts = cellParts.get(model)
  if (!parts) cellParts.set(model, (parts = new Map()))
  let part = parts.get(key)
  if (!part) {
    part =
      resolved.unit === 'day'
        ? {
            resolved,
            day: getCalendarDayState(model, resolved.value as DateString, props.gridMonth),
          }
        : { resolved, period: getCalendarPeriodState(model, resolved.unit, resolved.value) }
    parts.set(key, part)
  }
  return part
}

const CELL_FLAGS: Record<string, string> = {
  selected: 'data-selected',
  today: 'data-today',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
  highlighted: 'data-highlighted',
  rangeStart: 'data-range-start',
  rangeEnd: 'data-range-end',
  inRange: 'data-in-range',
  preview: 'data-preview',
  previewStart: 'data-preview-start',
  previewEnd: 'data-preview-end',
  current: 'data-current',
  hasSelection: 'data-has-selection',
}
const DAY_FLAGS = Object.keys(CELL_FLAGS).filter(
  (key) => key !== 'current' && key !== 'hasSelection',
)
const PERIOD_FLAGS = Object.keys(CELL_FLAGS).filter(
  (key) => key !== 'today' && key !== 'outsideMonth' && key !== 'weekend',
)

/** The `data-*` attributes of a part state's true flags. */
function flagsOf(state: object, keys: readonly string[]) {
  const out: Record<string, string | undefined> = {}
  for (const key of keys) out[CELL_FLAGS[key]] = flag((state as Record<string, boolean>)[key])
  return out
}

// React's names of the cell attributes core's ARIA props write.
const ARIA_NAMES: Record<string, string> = { tabIndex: 'tabindex' }

/** Core's ARIA props as attributes: `true` and `false` as text, `undefined` left out. */
function ariaOf(props: Props) {
  const out: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(props)) {
    out[ARIA_NAMES[name] ?? name] = value == null ? undefined : String(value)
  }
  return out
}

const CELL_ATTRIBUTES = [
  'role',
  'tabindex',
  'aria-selected',
  'aria-disabled',
  'aria-current',
  'aria-label',
  'aria-hidden',
  'data-value',
  ...Object.values(CELL_FLAGS),
]

function cellAttributes(state: unknown, options: unknown, props: CellProps) {
  const { day, period } = cellOf(state, options, props)
  if (day) {
    return {
      ...ariaOf(getCalendarCellAriaProps(day)),
      ...flagsOf(getCalendarDayCellPartState(day), Object.keys(CELL_FLAGS)),
    }
  }
  if (period) {
    return {
      ...ariaOf(getCalendarPeriodCellAriaProps(period)),
      ...flagsOf(getCalendarPeriodCellPartState(period), Object.keys(CELL_FLAGS)),
    }
  }
  return {}
}

function cellState(state: unknown, options: unknown, props: CellProps): CalendarCellPartState {
  const { day, period } = cellOf(state, options, props)
  return day
    ? getCalendarDayCellPartState(day)
    : period
      ? getCalendarPeriodCellPartState(period)
      : INERT_CALENDAR_CELL_PART_STATE
}

/** A Day's props: its Cell's date and the month of its grid, from the renderer's contexts. */
interface DayProps {
  date?: string | undefined
  gridMonth?: string | undefined
}

const dayOf = (state: unknown, options: unknown, props: DayProps) =>
  cellOf(state, options, { date: props.date, gridUnit: 'day', gridMonth: props.gridMonth }).day

/** A Month's or a Year's props: its Cell's unit and value, from the renderer's context. */
interface PeriodProps {
  cellUnit?: CalendarUnit | undefined
  cellValue?: string | undefined
}

function periodPartOf(
  state: unknown,
  options: unknown,
  props: PeriodProps,
  unit: 'month' | 'year',
): CalendarPeriodPartState {
  if (props.cellUnit !== unit || props.cellValue == null) return INERT_CALENDAR_PERIOD_PART_STATE
  const period = cellOf(state, options, {
    [unit]: props.cellValue,
    gridUnit: unit,
  }).period
  return period ? getCalendarPeriodPartState(period) : INERT_CALENDAR_PERIOD_PART_STATE
}

const periodSlot = (unit: 'month' | 'year') => ({
  props: {
    key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
    cellUnit: /* @__PURE__ */ opt.string({ internal: true }),
    cellValue: /* @__PURE__ */ opt.string({ internal: true }),
  },
  attrs: {
    [unit]: /* @__PURE__ */ names(
      PERIOD_FLAGS.map((key) => CELL_FLAGS[key]),
      (state, options, props) =>
        flagsOf(periodPartOf(state, options, props as PeriodProps, unit), PERIOD_FLAGS),
    ),
  },
  state: (state: unknown, options: unknown, props: unknown) =>
    periodPartOf(state, options, props as PeriodProps, unit),
})

/** The press of a Cell: a day's or a period's, the navigation of a coarser view's. */
function pressCell(event: Event, part: PartContext) {
  const { controller } = part.api as CalendarApi
  const { day, period } = cellOf(part.state, part.options, part.props as CellProps)
  if (day) {
    if (!day.hidden) controller.pressDay(day.date, event, 'pointer')
  } else if (period) {
    if (period.navigation) controller.pressNavigation(period.value, event, 'pointer')
    else controller.pressDay(period.value as DateString, event, 'pointer')
  }
}

/** Whether the controller holds the Cell's value as the focused one. */
function isFocusedCell(part: PartContext) {
  const model = calendarModel(part.state, part.options)
  const { day, period } = cellOf(part.state, part.options, part.props as CellProps)
  const value = day?.date ?? period?.value
  return value != null && (model.focusedDate === value || model.navFocused === value)
}

/**
 * Sends a Cell that has focus as it binds, and that the controller does not hold as focused, its
 * own `focus` event (a keyboard move into another page focuses the Cell before the renderer binds
 * it), once the update that bound it has settled: a state write made inside a Svelte attachment
 * does not render. Warns (development only) about a Cell without exactly one value of its grid's
 * unit.
 */
function bindCell(el: Element, part: PartContext) {
  if (activeElement(ownerDocument(el)) === el && !isFocusedCell(part)) {
    queueMicrotask(() => {
      if (el.isConnected && activeElement(ownerDocument(el)) === el && !isFocusedCell(part)) {
        el.dispatchEvent(new FocusEvent('focus'))
      }
    })
  }
  if (process.env.NODE_ENV === 'production') return undefined
  let last: unknown[] | undefined
  const check = () => {
    const props = part.props as CellProps
    const name = calendarNameOf(part.state, part.options)
    const key = [props.date, props.month, props.year, props.gridUnit, name]
    if (last?.every((value, index) => Object.is(value, key[index]))) return
    last = key
    resolveCalendarCellUnit(props, props.gridUnit, name)
  }
  check()
  return part.watchProps?.(check)
}

/** The Previous (`-1`) or Next (`1`) button. */
const navSlot = (direction: -1 | 1) => ({
  attrs: {
    type: 'button',
    'aria-label': (state: unknown, options: unknown) =>
      getCalendarNavLabel(calendarModel(state, options), direction),
    'aria-disabled': (state: unknown, options: unknown) =>
      aria(isNavDisabled(state as CalendarState, options as CalendarOptions, direction)),
    'data-disabled': (state: unknown, options: unknown) =>
      flag(isNavDisabled(state as CalendarState, options as CalendarOptions, direction)),
  },
  on: {
    click(event: MouseEvent, { api, state, options }: PartContext) {
      if (isNavDisabled(state as CalendarState, options as CalendarOptions, direction)) return
      ;(api as CalendarApi).controller.pageBy(
        direction,
        event,
        (event.detail ?? 0) === 0 ? 'keyboard' : 'pointer',
      )
    },
  },
  state: (state: unknown, options: unknown) => ({
    disabled: isNavDisabled(state as CalendarState, options as CalendarOptions, direction),
  }),
})

const isNavDisabled = (state: CalendarState, options: CalendarOptions, direction: -1 | 1) => {
  const model = calendarModel(state, options)
  return getCalendarPage(model, direction) == null || model.disabled
}

/** A grid of a unit: present while its view is shown, named by the Heading of its offset. */
const gridSlot = (unit: CalendarUnit) => ({
  props: {
    key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
    offset: /* @__PURE__ */ opt.number({
      default: 0,
      doc: 'Which of the visible pages this grid shows: 0 is the first.',
    }),
  },
  instant: true,
  present: (state: unknown, options: unknown) => {
    if (unit === 'month') {
      checkCalendarPart(
        'MonthGrid',
        (state as CalendarState).box.unit,
        calendarNameOf(state, options),
      )
    }
    return isCalendarViewShown(calendarModel(state, options), unit)
  },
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
      (state, options, props) => {
        const model = calendarModel(state, options)
        const offset = (props as { offset: number }).offset
        return ariaOf(
          getCalendarGridAriaProps(
            model,
            headingIdOf(state as CalendarState, offset),
            getCalendarHeading(model, offset),
            unit,
          ),
        )
      },
    ),
  },
  state: (state: unknown, options: unknown, props: unknown): Record<string, string> => {
    const model = calendarModel(state, options)
    const offset = (props as { offset: number }).offset
    if (unit === 'day') return { month: getCalendarGrid(model, offset).month }
    if (!isCalendarViewShown(model, unit)) {
      return unit === 'month' ? { year: '' } : { first: '', last: '' }
    }
    if (unit === 'month') return { year: getCalendarMonthGrid(model, offset).year }
    const page = getCalendarYearGrid(model, offset)
    return { first: page.first, last: page.last }
  },
})

const plainSlot = () => ({
  props: { key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) },
})

const hiddenStyle = (named: boolean) => (named ? namedInputStyle : pinnedInputStyle)
const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const namedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInput as Record<string, unknown>,
)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

const nameOf = (state: CalendarState, options: CalendarOptions) => state.field.name ?? options.name

/** The Root's element: the controller's, the development name check, focus and highlight moves. */
function bindRoot(el: Element, part: PartContext) {
  const state = part.state as CalendarState
  const { box } = state
  const controller = (part.api as CalendarApi).controller
  box.root = el as HTMLElement
  controller.setRoot(el as HTMLElement)
  const nameCheck = new CalendarNameCheck()
  let highlighted: string | null | undefined
  const sync = (first: boolean) => {
    const options = part.options as CalendarOptions
    calendarModel(part.state, options)
    nameCheck.check(el.getAttribute('aria-labelledby') ?? el.getAttribute('aria-label'))
    // A keyboard move into another page waits for its cells to render.
    controller.flushFocus()
    const next = getCalendarHighlightedValue(options)
    if (first || next !== highlighted) {
      highlighted = next
      controller.highlightDate(next)
    }
    controller.syncHiddenInput(box.hidden)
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

/** The Root's Field side for a kind (`GroupFieldLink`). */
function fieldKind(instance: AnyInstance): GroupFieldKind {
  const value = () => {
    const [state, options] = viewOf(instance)
    return valueOf(state, options)
  }
  const mode = () => modeOf(...viewOf(instance))
  const unit = () => viewOf(instance)[0].box.unit
  return {
    value: () => validationValueOf(...viewOf(instance)),
    registration: (_, __, disabled) => ({ enabled: !disabled, name: viewOf(instance)[1].name }),
    formValue: () => getCalendarFieldValue(mode(), value(), unit()),
    filled: () => isCalendarFilled(mode(), value(), unit()),
    dirty: (_, initial) => !isCalendarValueEqual(mode(), value(), initial, unit()),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? viewOf(instance)[1].name,
    control: () => viewOf(instance)[0].box.root ?? null,
  }
}

/**
 * A calendar's side of its Field (`GroupFieldLink`): the Root is the Field's control, registered
 * under its id with the form value (`2026-11-07`, the values joined with commas, or a range's
 * `start/end`); a change clears the Form's errors under the Field's name, sets dirty against the
 * initial value and filled, and validates.
 */
export class CalendarFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, fieldKind(instance))
  }
}

/** The tags of the parts a renderer renders (`scripts/ui/gen-parts.ts`). */
export const calendarTags = {
  root: 'div',
  prevButton: 'button',
  nextButton: 'button',
  heading: 'h2',
  viewTrigger: 'button',
  grid: 'table',
  monthGrid: 'table',
  yearGrid: 'table',
  gridHeader: 'thead',
  headerCell: 'th',
  gridBody: 'tbody',
  gridRow: 'tr',
  cell: 'td',
  day: 'span',
  month: 'span',
  year: 'span',
  hiddenInput: 'input',
  endInput: 'input',
  entry: 'input',
  status: 'span',
} as const

/**
 * A calendar of `unit` as a primitive, a range one when `range`, else single or `multiple`. The
 * renderer renders the Root, then `hiddenInput`, `endInput` (a range), one `entry` per
 * `calendarHiddenInputs(...).entries` (keyed by the entry's `key`) and `status` (with
 * `calendarStatus(...)` as its text) as the Root's next siblings. A Grid, MonthGrid and YearGrid
 * gives the Cells inside it its unit and month (`gridUnit`, `gridMonth`), and a Cell the Day,
 * Month and Year inside it its unit and value.
 */
export function defineCalendar(name: string, unit: CalendarUnit, range: boolean) {
  const componentName = name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())
  return definePrimitive({
    name,
    options: /* @__PURE__ */ defineOptions({
      value: /* @__PURE__ */ opt.value<unknown, typeof REASONS.pointer | typeof REASONS.keyboard>({
        controlled: true,
        reasons: [REASONS.pointer, REASONS.keyboard],
        doc: 'The selected value, `null` for none.',
      }),
      view: /* @__PURE__ */ opt.value<CalendarView, CalendarMonthChangeReasonValue>({
        controlled: true,
        default: unit,
        reasons: [REASONS.pointer, REASONS.keyboard, REASONS.none],
        doc: 'The view shown.',
      }),
      multiple: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether several values can be selected.',
      }),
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
        doc: 'Whether the user must choose a value before submitting a form.',
      }),
      name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
      form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
      locale: /* @__PURE__ */ opt.string({
        default: 'en-US',
        doc: 'The BCP 47 locale of the names, digits and first day of the week.',
      }),
      timeZone: /* @__PURE__ */ opt.string({
        doc: 'The time zone that decides what today is, when `today` is not given.',
      }),
      disallowEmptySelection: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether the last selected value cannot be deselected.',
      }),
      maxSelected: /* @__PURE__ */ opt.number({
        doc: '`multiple` only: the most values that can be selected.',
      }),
      labels: /* @__PURE__ */ opt.value<Partial<CalendarLabels> | undefined>({
        doc: 'The texts the calendar adds.',
      }),
      min: /* @__PURE__ */ opt.string({ doc: 'The earliest value that can be focused or chosen.' }),
      max: /* @__PURE__ */ opt.string({ doc: 'The latest value that can be focused or chosen.' }),
      isDateUnavailable: /* @__PURE__ */ opt.callback<
        (date: DateString, anchor: DateString | null) => boolean
      >({ doc: 'Whether a date can be focused but not chosen.' }),
      isDateDisabled: /* @__PURE__ */ opt.callback<(date: DateString) => boolean>({
        doc: 'Whether a date is disabled.',
      }),
      isMonthUnavailable: /* @__PURE__ */ opt.callback<
        (month: MonthString, anchor: MonthString | null) => boolean
      >({ doc: 'Whether a month can be focused but not chosen.' }),
      isMonthDisabled: /* @__PURE__ */ opt.callback<(month: MonthString) => boolean>({
        doc: 'Whether a month is disabled.',
      }),
      isYearUnavailable: /* @__PURE__ */ opt.callback<
        (year: YearString, anchor: YearString | null) => boolean
      >({ doc: 'Whether a year can be focused but not chosen.' }),
      isYearDisabled: /* @__PURE__ */ opt.callback<(year: YearString) => boolean>({
        doc: 'Whether a year is disabled.',
      }),
      firstDayOfWeek: /* @__PURE__ */ opt.number({
        doc: 'The first day of the week, 0 (Sunday) to 6 (Saturday).',
      }),
      visibleMonth: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The first visible month. Use when controlled.',
      }),
      defaultVisibleMonth: /* @__PURE__ */ opt.string({
        doc: 'The first visible month when initially rendered.',
      }),
      onVisibleMonthChange: /* @__PURE__ */ opt.callback<
        (month: MonthString, details: ReturnType<typeof createCalendarChangeDetails>) => void
      >({ doc: 'Event handler called when the first visible month changes.' }),
      visibleMonths: /* @__PURE__ */ opt.number({
        default: 1,
        doc: 'The number of months shown.',
      }),
      pageBehavior: /* @__PURE__ */ opt.enum(['visible', 'single'] as const, {
        default: 'visible',
        doc: 'Whether Previous and Next move by every visible page or by one.',
      }),
      fixedWeeks: /* @__PURE__ */ opt.boolean({
        default: false,
        doc: 'Whether every month shows six weeks.',
      }),
      today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
      highlightedDate: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The date that holds focus.',
      }),
      highlightedMonth: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The month that holds focus.',
      }),
      highlightedYear: /* @__PURE__ */ opt.value<string | null | undefined>({
        doc: 'The year that holds focus.',
      }),
      onHighlightChange: /* @__PURE__ */ opt.callback<(value: any) => void>({
        doc: 'Event handler called when the focused value changes.',
      }),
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
        (year: YearString, details: ReturnType<typeof createCalendarChangeDetails>) => void
      >({ doc: 'Event handler called when the first visible year changes.' }),
      visibleYears: /* @__PURE__ */ opt.number({
        doc: 'The number of years shown side by side.',
      }),
      /** The public name the development warnings use (a picker's calendar). */
      componentName: /* @__PURE__ */ opt.string({ internal: true }),
      /** Whether the `value` is controlled without `onValueChange`: a month or year root warns. */
      valueWithoutHandler: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
      /** The renderer's text direction: `rtl` swaps the arrow keys. */
      direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, {
        default: 'ltr',
        internal: true,
      }),
    }),
    uses: [
      /* @__PURE__ */ fieldControl({
        value: (state: CalendarState, options: CalendarOptions) =>
          validationValueOf(state, options),
        disabled: isDisabled,
        input: 'hiddenInput',
      }),
    ],
    state: () => ({
      pageMonth: undefined as string | null | undefined,
      pageYear: undefined as string | null | undefined,
      revision: 0,
      hydrated: false,
      box: { unit, range, name: componentName } as CalendarBox,
    }),
    client: () => ({ hydrated: true }),
    api: (context): Omit<CalendarApi, 'fieldScope'> => {
      const { instance } = context
      const box = (context.state as unknown as CalendarState).box
      paramsOf(...viewOf(instance))
      const controller = controllerOf(box)
      const options = () => viewOf(instance)[1]
      box.commit = (value, reason, event) => {
        const details = createCalendarChangeDetails(reason, event)
        context.change('value', value as never, {
          reason: details.reason as never,
          event,
          shared: details as never,
        })
      }
      box.setVisibleMonth = (month, reason, event) =>
        runCalendarChange(month, reason, event, options().onVisibleMonthChange, (next) =>
          context.set('pageMonth' as never, next as never),
        )
      box.setVisibleYear = (year, reason, event) =>
        runCalendarChange(year, reason, event, options().onVisibleYearChange, (next) =>
          context.set('pageYear' as never, next as never),
        )
      box.setView = (view, reason, event) => {
        const details = createCalendarChangeDetails(reason, event)
        return context.change('view', view as never, {
          reason: details.reason as never,
          event,
          shared: details as never,
        })
      }
      box.highlight = (value) => options().onHighlightChange?.(value)
      box.reset = () => {
        if (options().value === undefined) {
          context.set('value' as never, initialOf(...viewOf(instance)).value as never)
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
          role: 'group',
          'aria-disabled': (state, options) =>
            aria(isDisabled(state as unknown as CalendarState, options as CalendarOptions)),
          'aria-invalid': () => undefined,
          'data-disabled': (state, options) =>
            flag(isDisabled(state as unknown as CalendarState, options as CalendarOptions)),
          'data-readonly': (_, options) => flag((options as CalendarOptions).readOnly),
          'data-required': (_, options) => flag((options as CalendarOptions).required),
          'data-multiple': (state, options) =>
            flag(
              modeOf(state as unknown as CalendarState, options as CalendarOptions) === 'multiple',
            ),
          'data-range': (state) => flag((state as unknown as CalendarState).box.range),
          'data-empty': (state, options) => {
            const view = state as unknown as CalendarState
            const opts = options as CalendarOptions
            return flag(!isCalendarFilled(modeOf(view, opts), valueOf(view, opts), view.box.unit))
          },
          'data-view': (state, options) => calendarModel(state, options).view,
        },
        on: {
          keydown(event, { api }) {
            ;(api as CalendarApi).controller.onKeyDown(event)
          },
          focusin(_, { api }) {
            ;((api as CalendarApi).fieldScope() as FieldLike | undefined)?.setFocused(true)
          },
          focusout(event, { el, api, state, options }) {
            if (contains(el, (event as FocusEvent).relatedTarget as Element | null)) return
            ;(api as CalendarApi).controller.onBlur()
            const field = (api as CalendarApi).fieldScope() as FieldLike | undefined
            field?.setTouched(true)
            field?.setFocused(false)
            if (field?.validationMode === 'onBlur') {
              field.validation.commit(
                validationValueOf(state as CalendarState, options as CalendarOptions),
              )
            }
          },
          pointerleave(_, { api }) {
            ;(api as CalendarApi).controller.onPointerLeave()
          },
        },
        bind: bindRoot,
        state: (state, options) => {
          const view = state as unknown as CalendarState
          const opts = options as CalendarOptions
          const mode = modeOf(view, opts)
          return {
            disabled: isDisabled(view, opts),
            readOnly: opts.readOnly,
            required: opts.required,
            multiple: mode === 'multiple',
            range: mode === 'range',
            empty: !isCalendarFilled(mode, valueOf(view, opts), view.box.unit),
            view: calendarModel(view, opts).view,
          }
        },
      }),
      prevButton: slot(navSlot(-1)),
      nextButton: slot(navSlot(1)),
      heading: slot({
        props: {
          key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
          offset: /* @__PURE__ */ opt.number({
            default: 0,
            doc: 'Which of the visible pages this heading names: 0 is the first.',
          }),
        },
        attrs: {
          id: (state, _, props) =>
            headingIdOf(state as unknown as CalendarState, (props as { offset: number }).offset),
          // The first one is a polite live region, so a new page is announced.
          'aria-live': (_, __, props) =>
            (props as { offset: number }).offset === 0 ? 'polite' : undefined,
          'aria-atomic': (_, __, props) =>
            (props as { offset: number }).offset === 0 ? 'true' : undefined,
        },
      }),
      viewTrigger: slot({
        instant: true,
        present: (state, options) =>
          checkCalendarPart(
            'ViewTrigger',
            (state as unknown as CalendarState).box.unit,
            calendarNameOf(state, options),
          ),
        attrs: {
          type: 'button',
          'aria-label': (state, options) =>
            getCalendarViewTriggerLabel(calendarModel(state, options)),
          'aria-disabled': (state, options) => aria(calendarModel(state, options).disabled),
          'data-view': (state, options) => calendarModel(state, options).view,
          'data-disabled': (state, options) => flag(calendarModel(state, options).disabled),
        },
        on: {
          click(event, { api, state, options }) {
            if (calendarModel(state, options).disabled) return
            ;(api as CalendarApi).controller.cycleView(
              event,
              (event.detail ?? 0) === 0 ? 'keyboard' : 'pointer',
            )
          },
        },
        state: (state, options) => {
          const model = calendarModel(state, options)
          return { view: model.view, disabled: model.disabled }
        },
      }),
      grid: slot(gridSlot('day')),
      monthGrid: slot(gridSlot('month')),
      yearGrid: slot(gridSlot('year')),
      gridHeader: slot(plainSlot()),
      gridBody: slot(plainSlot()),
      gridRow: slot(plainSlot()),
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
                  calendarModel(state, options).locale,
                  (props as { weekday: number }).weekday,
                ),
              ),
          ),
        },
      }),
      cell: slot({
        props: {
          key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
          date: /* @__PURE__ */ opt.string({ doc: 'The date of the cell, `2026-11-07`.' }),
          month: /* @__PURE__ */ opt.string({ doc: 'The month of the cell, `2026-11`.' }),
          year: /* @__PURE__ */ opt.string({ doc: 'The year of the cell, `2026`.' }),
          /** The unit of the grid the Cell is placed in. */
          gridUnit: /* @__PURE__ */ opt.string({ internal: true }),
          /** The month of the day grid the Cell is placed in; empty in a month or year grid. */
          gridMonth: /* @__PURE__ */ opt.string({ internal: true }),
        },
        attrs: {
          cell: /* @__PURE__ */ names(CELL_ATTRIBUTES, (state, options, props) =>
            cellAttributes(state, options, props as CellProps),
          ),
        },
        on: {
          click: (event, part) => pressCell(event, part),
          focus(_, { api, state, options, props }) {
            const { controller } = api as CalendarApi
            const { day, period } = cellOf(state, options, props as CellProps)
            if (day) controller.onDayFocus(day.date)
            else if (period) controller.onPeriodFocus(period.unit, period.value)
          },
          pointerenter(_, { api, state, options, props }) {
            const { controller } = api as CalendarApi
            const { day, period } = cellOf(state, options, props as CellProps)
            if (day) controller.onDayHover(day.date)
            else if (period && !period.navigation) controller.onDayHover(period.value)
          },
        },
        bind: bindCell,
        state: (state, options, props) => cellState(state, options, props as CellProps),
      }),
      day: slot({
        props: {
          key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
          /** The date of the Cell the Day is placed in. */
          date: /* @__PURE__ */ opt.string({ internal: true }),
          /** The month of the grid the Cell is placed in. */
          gridMonth: /* @__PURE__ */ opt.string({ internal: true }),
        },
        instant: true,
        // An outside day that another visible month shows renders nothing.
        present: (state, options, props) => !dayOf(state, options, props as DayProps)?.hidden,
        attrs: {
          day: /* @__PURE__ */ names(
            DAY_FLAGS.map((key) => CELL_FLAGS[key]),
            (state, options, props) => {
              const day = dayOf(state, options, props as DayProps)
              return day ? flagsOf(getCalendarDayPartState(day), DAY_FLAGS) : {}
            },
          ),
        },
        state: (state, options, props) => {
          const day = dayOf(state, options, props as DayProps)
          return day
            ? getCalendarDayPartState(day)
            : getCalendarDayPartState(
                getCalendarDayState(calendarModel(state, options), '' as DateString),
              )
        },
      }),
      month: slot(periodSlot('month')),
      year: slot(periodSlot('year')),
      hiddenInput: slot({
        attrs: {
          id: (state, options) => calendarHiddenInputs(state, options).input.id,
          name: (state, options) => calendarHiddenInputs(state, options).input.name,
          form: (_, options) => (options as CalendarOptions).form,
          type: (state, options) => calendarHiddenInputs(state, options).input.type,
          value: (state, options) => calendarHiddenInputs(state, options).input.value,
          min: (state, options) => calendarHiddenInputs(state, options).input.min,
          max: (state, options) => calendarHiddenInputs(state, options).input.max,
          step: (state, options) => calendarHiddenInputs(state, options).input.step,
          disabled: (state, options) =>
            flag(isDisabled(state as unknown as CalendarState, options as CalendarOptions)),
          required: (state, options) => flag(calendarHiddenInputs(state, options).input.required),
          readonly: (_, options) => flag((options as CalendarOptions).readOnly),
          style: (state, options) =>
            hiddenStyle(
              Boolean(nameOf(state as unknown as CalendarState, options as CalendarOptions)),
            ),
          tabindex: '-1',
          'aria-hidden': 'true',
        },
        on: {
          focus(_, { state }) {
            // Moves focus to the value that holds the tab stop.
            ;(state as CalendarState).box.root
              ?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
              ?.focus()
          },
          invalid(_, { el }) {
            ;(el as HTMLElement).style.width = '1px'
            ;(el as HTMLElement).style.height = '1px'
          },
        },
        bind: (el, part) => {
          const { box } = part.state as CalendarState
          const { controller } = part.api as CalendarApi
          box.hidden = el as HTMLInputElement
          controller.syncHiddenInput(box.hidden)
          const stop = part.watchProps?.(() => controller.syncHiddenInput(box.hidden))
          return () => {
            stop?.()
            if (box.hidden === el) box.hidden = null
            controller.syncHiddenInput(null)
          }
        },
      }),
      endInput: slot({
        instant: true,
        present: (state, options) => calendarHiddenInputs(state, options).endInput !== undefined,
        attrs: {
          type: (state, options) => calendarHiddenInputs(state, options).endInput?.type ?? 'date',
          form: (_, options) => (options as CalendarOptions).form,
          name: (state, options) => calendarHiddenInputs(state, options).endInput?.name,
          value: (state, options) => calendarHiddenInputs(state, options).endInput?.value,
          min: (state, options) => calendarHiddenInputs(state, options).endInput?.min,
          max: (state, options) => calendarHiddenInputs(state, options).endInput?.max,
          step: (state, options) => calendarHiddenInputs(state, options).endInput?.step,
          disabled: (state, options) =>
            flag(isDisabled(state as unknown as CalendarState, options as CalendarOptions)),
          required: (state, options) =>
            flag(calendarHiddenInputs(state, options).endInput?.required),
          readonly: (_, options) => flag((options as CalendarOptions).readOnly),
          style: (state, options) =>
            hiddenStyle(
              Boolean(nameOf(state as unknown as CalendarState, options as CalendarOptions)),
            ),
          tabindex: '-1',
          'aria-hidden': 'true',
        },
      }),
      entry: slot({
        props: {
          /** The entry's `key` among `calendarHiddenInputs(...).entries`. */
          key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        },
        attrs: {
          type: 'hidden',
          form: (_, options) => (options as CalendarOptions).form,
          name: (state, options, props) =>
            calendarHiddenInputs(state, options).entries.find(
              (entry) => entry.key === (props as { key: unknown }).key,
            )?.name,
          value: (state, options, props) =>
            calendarHiddenInputs(state, options).entries.find(
              (entry) => entry.key === (props as { key: unknown }).key,
            )?.value,
          disabled: (state, options) =>
            flag(isDisabled(state as unknown as CalendarState, options as CalendarOptions)),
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
}

/**
 * Calendar: a grid of days to choose one date or several, as a primitive (01 · The primitive): the
 * shared calendar layer (`defineCalendar`) of unit `day`.
 */
export const calendarPrimitive = /* @__PURE__ */ defineCalendar('calendar', 'day', false)

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const calendarSamples = {
  value: ['2026-11-07', null],
  defaultValue: [undefined, '2026-12-25'],
  name: [undefined, 'date'],
  defaultView: [undefined, 'month', 'year'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const calendarTree = /* @__PURE__ */ calendarTreeOf('Calendar', 'Date', 'day', false)
