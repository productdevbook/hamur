import {
  CALENDAR_HEATMAP_DEFAULTS,
  CALENDAR_HEATMAP_WARNINGS,
  REASONS,
  getCalendarFocusTarget,
  getCalendarHeatmapActiveDay,
  getCalendarHeatmapCalendarKey,
  getCalendarHeatmapCellAttributes,
  getCalendarHeatmapCellState,
  getCalendarHeatmapDayLevel,
  getCalendarHeatmapDayState,
  getCalendarHeatmapGridAriaProps,
  getCalendarHeatmapGridLabel,
  getCalendarHeatmapInvalidKeys,
  getCalendarHeatmapLayout,
  getCalendarHeatmapLegend,
  getCalendarHeatmapMonthHeaderAttributes,
  getCalendarHeatmapMonthText,
  getCalendarHeatmapRootState,
  getCalendarHeatmapWeekdayHeaderAttributes,
  getCalendarHeatmapWeekdayText,
  getCalendarPress,
  getCalendarStatusMessage,
  isCalendarHeatmapRangeInverted,
  isCalendarNavigationKey,
  isValidDate,
  resolveCalendarHeatmapModel,
  styleToString,
} from '@hamur/ui-core'
import type {
  CalendarHeatmapActiveDay,
  CalendarHeatmapCellState,
  CalendarHeatmapData,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapInput,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapModel,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState,
  CalendarHeatmapSelectionMode,
  CalendarHeatmapValue,
  CalendarInteraction,
  DateString,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, names, opt, ref } from '@hamur/ui-core/primitive/index'
import type { PartContext, PartTree } from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { closest, contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { createCalendarChangeDetails, getTodayDate } from './calendar'
import type { CalendarKeyboardEvent } from './calendar'

export type {
  CalendarHeatmapActiveDay,
  CalendarHeatmapCellState,
  CalendarHeatmapData,
  CalendarHeatmapGetAriaValueText,
  CalendarHeatmapGetLevel,
  CalendarHeatmapLabels,
  CalendarHeatmapLayout,
  CalendarHeatmapOrientation,
  CalendarHeatmapRootState,
  CalendarHeatmapSelectionMode,
  CalendarHeatmapValue,
} from '@hamur/ui-core'

/**
 * CalendarHeatmap as a primitive (01 · The primitive) beside the calendar layer, not a kind of
 * it: a range of days in week columns, each day's value mapped to a level, with Calendar's date
 * keys (arrows transposed in the horizontal orientation), selection and status texts.
 * `CalendarHeatmapController` is the runtime; each instance keeps one in its state's `box`.
 */

type ChangeReason = typeof REASONS.pointer | typeof REASONS.keyboard

export interface CalendarHeatmapControllerParams extends CalendarHeatmapInput {
  /** Reports a new value; the adapter builds the event details and commits unless canceled. */
  commit(value: CalendarHeatmapValue, reason: ChangeReason, event: Event): void
  /** The day that has focus changed; `null` when focus left the grid. */
  onHighlightChange?: ((date: DateString | null) => void) | undefined
}

const CELL_SELECTOR = '[role="gridcell"][data-date]:not([data-padding])'

/**
 * The keys, presses, focus and hover of the heatmap that do not depend on a framework. The
 * adapter owns the value (controlled or not) and the options and tells the controller through
 * `getParams`. `onUpdate` signals a change every Cell reads; `onHover` one only ActiveDay reads.
 */
export class CalendarHeatmapController {
  private interaction: CalendarInteraction = {
    anchor: null,
    hovered: null,
    activeDate: null,
    focusedDate: null,
    status: '',
  }
  private pointer: DateString | null = null
  private cache: {
    params: CalendarHeatmapControllerParams
    interaction: CalendarInteraction
    model: CalendarHeatmapModel
  } | null = null
  private grid: HTMLElement | null = null

  /** Called after a change the Cells read: the selection, the preview, the focus, the status. */
  onUpdate: (() => void) | undefined
  /** Called after the hovered day changed. */
  onHover: (() => void) | undefined

  constructor(private readonly getParams: () => CalendarHeatmapControllerParams) {}

  setGrid(element: HTMLElement | null) {
    this.grid = element
  }

  model(): CalendarHeatmapModel {
    const params = this.getParams()
    if (this.cache && this.cache.params === params && this.cache.interaction === this.interaction) {
      return this.cache.model
    }
    const model = resolveCalendarHeatmapModel(params, this.interaction)
    this.cache = { params, interaction: this.interaction, model }
    return model
  }

  /** The day the pointer is over, `null` when it is over none. */
  get hovered() {
    return this.pointer
  }

  /** The text of the range status region. */
  get status() {
    return this.interaction.status
  }

  private update(next: Partial<CalendarInteraction>) {
    this.interaction = { ...this.interaction, ...next }
    this.onUpdate?.()
  }

  private findCell(date: string): HTMLElement | null {
    if (!this.grid) return null
    for (const element of this.grid.querySelectorAll<HTMLElement>(CELL_SELECTOR)) {
      if (element.getAttribute('data-date') === date) return element
    }
    return null
  }

  private cellDate(target: EventTarget | null): DateString | null {
    const date = closest(target as Node | null, CELL_SELECTOR)?.getAttribute('data-date')
    return isValidDate(date) ? date : null
  }

  onKeyDown = (event: CalendarKeyboardEvent) => {
    const native = event.nativeEvent ?? (event as unknown as Event)
    const model = this.model()
    if (event.key === 'Escape') {
      if (model.calendar.anchor) {
        event.preventDefault()
        event.stopPropagation()
        this.update({
          anchor: null,
          hovered: null,
          status: getCalendarStatusMessage(model.calendar, { type: 'cancel' }),
        })
      }
      return
    }
    const from = this.cellDate(event.target)
    if (!from) return
    if (event.key === 'Enter' || event.key === ' ') {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      this.press(from, native, REASONS.keyboard)
      return
    }
    if (!isCalendarNavigationKey(event.key)) return
    const edge = event.key === 'Home' || event.key === 'End'
    if (event.altKey || event.metaKey || (event.ctrlKey && !edge)) return
    event.preventDefault()
    const key = getCalendarHeatmapCalendarKey(event.key, model.orientation, model.rtl)
    const target = getCalendarFocusTarget(model.calendar, from, key, event.shiftKey, event.ctrlKey)
    if (!target) return
    this.update({ activeDate: target, hovered: null })
    this.findCell(target)?.focus()
  }

  /** A day was pressed: a click (`pointer`) or Enter and Space on it (`keyboard`). */
  press(date: DateString, event: Event, reason: ChangeReason) {
    const model = this.model()
    const press = getCalendarPress(model.calendar, date)
    if (!press) return
    const status = !press.commit
      ? getCalendarStatusMessage(model.calendar, { type: 'start', date })
      : model.selectionMode === 'range'
        ? getCalendarStatusMessage(model.calendar, {
            type: 'commit',
            value: press.value as { start: string; end: string },
          })
        : this.interaction.status
    this.update({ anchor: press.anchor, hovered: null, activeDate: date, status })
    if (press.commit) {
      this.getParams().commit((press.value ?? null) as CalendarHeatmapValue, reason, event)
    }
  }

  onCellFocus(date: DateString) {
    const changed = this.interaction.focusedDate !== date
    this.update({ activeDate: date, focusedDate: date })
    if (changed) this.getParams().onHighlightChange?.(date)
  }

  onCellHover(date: DateString | null) {
    if (this.pointer === date) return
    this.pointer = date
    this.onHover?.()
    if (this.interaction.anchor && this.interaction.hovered !== date) {
      this.update({ hovered: date })
    }
  }

  /** Focus left the grid. */
  onBlur() {
    if (this.interaction.focusedDate != null) {
      this.update({ focusedDate: null })
      this.getParams().onHighlightChange?.(null)
    }
  }

  /** Moves the tab stop to `date`, and focus with it while focus is inside the grid (`highlightedDate`). */
  highlightDate(date: string | null | undefined) {
    if (!isValidDate(date)) return
    if (this.interaction.activeDate !== date) this.update({ activeDate: date })
    if (this.interaction.focusedDate != null && this.interaction.focusedDate !== date) {
      this.findCell(date)?.focus()
    }
  }

  dispose() {
    this.grid = null
    this.onUpdate = undefined
    this.onHover = undefined
  }
}

/** What an instance keeps across a rebuilt api: the controller, its params and its callbacks. */
export interface CalendarHeatmapBox {
  controller?: CalendarHeatmapController | undefined
  params?: CalendarHeatmapControllerParams | undefined
  key?: unknown[] | undefined
  today?: { zone: string | undefined; date: DateString } | undefined
  commit?: ((value: CalendarHeatmapValue, reason: ChangeReason, event: Event) => void) | undefined
  highlight?: ((date: DateString | null) => void) | undefined
  scroll?: (() => void) | undefined
  checked?: unknown[] | undefined
  active?:
    | { model: CalendarHeatmapModel; date: string | null; day: CalendarHeatmapActiveDay | null }
    | undefined
}

/** The state as the attributes read it. */
export interface CalendarHeatmapState {
  readonly value: unknown
  /** Raised each time the controller's interaction state changes. */
  readonly revision: number
  /** Raised each time the hovered day changes. */
  readonly hover: number
  readonly hydrated: boolean
  /** The Captions bound: while one is, it names the Grid. */
  readonly captioned: number
  /** The ids of the LegendItems bound, by level. */
  readonly legend: Readonly<Record<number, string>>
  readonly box: CalendarHeatmapBox
}

/** The resolved options. */
export interface CalendarHeatmapOptions {
  readonly data: CalendarHeatmapData
  readonly start?: string | undefined
  readonly end?: string | undefined
  readonly today?: string | undefined
  readonly timeZone?: string | undefined
  readonly locale: string
  readonly firstDayOfWeek?: number | undefined
  readonly orientation: CalendarHeatmapOrientation
  readonly levels: number
  readonly getLevel?: CalendarHeatmapGetLevel | undefined
  readonly getAriaValueText?: CalendarHeatmapGetAriaValueText | undefined
  readonly selectionMode: CalendarHeatmapSelectionMode
  readonly value?: unknown
  readonly highlightedDate?: string | null | undefined
  readonly onHighlightChange?: ((date: DateString | null) => void) | undefined
  readonly labels?: Partial<CalendarHeatmapLabels> | undefined
  readonly direction: 'ltr' | 'rtl'
}

/** The api of an instance. */
export interface CalendarHeatmapApi {
  readonly controller: CalendarHeatmapController
  /** A Caption bound: it names the Grid until it unbinds. */
  countCaption(): () => void
  /** A LegendItem of `level` bound with `id`: the Cells of that level are described by it. */
  registerLegendItem(level: number, id: string): () => void
}

const flag = (value: unknown) => (value ? '' : undefined)

function todayOf(state: CalendarHeatmapState, options: CalendarHeatmapOptions) {
  if (options.today != null) return options.today
  if (!state.hydrated) return null
  const { box } = state
  if (!box.today || box.today.zone !== options.timeZone) {
    box.today = { zone: options.timeZone, date: getTodayDate(options.timeZone) }
  }
  return box.today.date
}

/** The controller's params, the same object while what they read holds. */
function paramsOf(state: CalendarHeatmapState, options: CalendarHeatmapOptions) {
  const { box } = state
  checkOptions(options, box)
  const today = todayOf(state, options)
  const key = [
    state.revision,
    state.value,
    today,
    options.data,
    options.start,
    options.end,
    options.locale,
    options.firstDayOfWeek,
    options.orientation,
    options.levels,
    options.getLevel,
    options.getAriaValueText,
    options.selectionMode,
    options.labels,
    options.direction,
    // Not a param: a new one makes the Root evaluate again and move the tab stop.
    options.highlightedDate,
  ]
  if (box.params && box.key?.every((part, index) => Object.is(part, key[index]))) {
    return box.params
  }
  box.key = key
  box.params = {
    data: options.data,
    start: options.start,
    end: options.end,
    today,
    locale: options.locale,
    firstDayOfWeek: options.firstDayOfWeek,
    orientation: options.orientation,
    levels: options.levels,
    getLevel: options.getLevel,
    getAriaValueText: options.getAriaValueText,
    selectionMode: options.selectionMode,
    value: state.value,
    labels: options.labels,
    rtl: options.direction === 'rtl',
    commit: (value, reason, event) => box.commit?.(value, reason, event),
    onHighlightChange: (date) => box.highlight?.(date),
  }
  return box.params
}

const controllerOf = (box: CalendarHeatmapBox) =>
  (box.controller ??= new CalendarHeatmapController(() => box.params!))

/** The model of the heatmap for the state and the options. */
export function calendarHeatmapModel(state: unknown, options: unknown): CalendarHeatmapModel {
  const view = state as CalendarHeatmapState
  paramsOf(view, options as CalendarHeatmapOptions)
  return controllerOf(view.box).model()
}

/** The weeks, months, weekdays and rows of the grid (a Grid's function child). */
export const getCalendarHeatmapGridData = (state: unknown, options: unknown): CalendarHeatmapLayout =>
  getCalendarHeatmapLayout(calendarHeatmapModel(state, options))

/** The Root's state (its render functions'): the range, `max`, `total` and the highlighted day. */
export const getCalendarHeatmapState = (state: unknown, options: unknown): CalendarHeatmapRootState =>
  getCalendarHeatmapRootState(calendarHeatmapModel(state, options))

/** The day ActiveDay shows: the hovered day, else the focused one; `null` for none. */
export function getCalendarHeatmapActiveDayData(
  state: unknown,
  options: unknown,
): CalendarHeatmapActiveDay | null {
  const view = state as CalendarHeatmapState
  // Read so a hover reaches ActiveDay.
  void view.hover
  const model = calendarHeatmapModel(state, options)
  const date = controllerOf(view.box).hovered ?? model.calendar.focusedDate
  const { box } = view
  if (box.active?.model !== model || box.active.date !== date) {
    box.active = { model, date, day: getCalendarHeatmapActiveDay(model, date) }
  }
  return box.active.day
}

/** The text ActiveDay renders without children. */
export const getCalendarHeatmapActiveDayText = (state: unknown, options: unknown) =>
  getCalendarHeatmapActiveDayData(state, options)?.text ?? ''

/** The text a MonthHeader renders without children: the short month name. */
export const getCalendarHeatmapMonthLabel = (state: unknown, options: unknown, month?: string) =>
  getCalendarHeatmapMonthText(calendarHeatmapModel(state, options), month)

/** The text a WeekdayHeader renders without children: the short weekday name. */
export const getCalendarHeatmapWeekdayLabel = (
  state: unknown,
  options: unknown,
  weekday?: number,
) => getCalendarHeatmapWeekdayText(calendarHeatmapModel(state, options), weekday)

/** The text a LegendItem renders without children: the values its level covers. */
export function getCalendarHeatmapLevelLabel(state: unknown, options: unknown, level?: number) {
  const levels = getCalendarHeatmapLegend(calendarHeatmapModel(state, options))
  return typeof level === 'number' ? (levels[level]?.text ?? '') : ''
}

/** The text of the status region: what a range press announces. */
export function calendarHeatmapStatus(state: unknown, options: unknown) {
  calendarHeatmapModel(state, options)
  return controllerOf((state as CalendarHeatmapState).box).status
}

/** Development checks of the options: invalid data, an inverted range, too few levels. */
function checkOptions(options: CalendarHeatmapOptions, box: CalendarHeatmapBox) {
  if (process.env.NODE_ENV === 'production') return
  const key = [options.data, options.start, options.end, options.levels]
  if (box.checked?.every((part, index) => Object.is(part, key[index]))) return
  box.checked = key
  const invalid = getCalendarHeatmapInvalidKeys(options.data)
  if (invalid.length) {
    warn(
      CALENDAR_HEATMAP_WARNINGS.invalidData.replace(
        '{keys}',
        invalid.map((entry) => JSON.stringify(entry)).join(', '),
      ),
    )
  }
  if (isCalendarHeatmapRangeInverted(options.start, options.end)) {
    warn(CALENDAR_HEATMAP_WARNINGS.invertedRange)
  }
  if (!(Math.floor(Number(options.levels)) >= 2)) warn(CALENDAR_HEATMAP_WARNINGS.levels)
}

interface CellProps {
  date?: string | undefined
}

function cellDay(state: unknown, options: unknown, props: CellProps) {
  const model = calendarHeatmapModel(state, options)
  const date = (isValidDate(props.date) ? props.date : '0001-01-01') as DateString
  return { model, day: getCalendarHeatmapDayState(model, date) }
}

const CELL_NAMES = [
  'role',
  'tabindex',
  'aria-label',
  'aria-selected',
  'aria-current',
  'data-date',
  'data-level',
  'data-empty',
  'data-padding',
  'data-today',
  'data-weekend',
  'data-highlighted',
  'data-selected',
  'data-range-start',
  'data-range-end',
  'data-in-range',
  'data-preview',
  'style',
]

const plainSlot = () => ({
  props: { key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) },
})

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/** Scrolls the Viewport to the range's end: the inline end, or the bottom of a vertical grid. */
function scrollToEnd(el: HTMLElement, orientation: CalendarHeatmapOrientation) {
  if (orientation === 'vertical') {
    el.scrollTop = el.scrollHeight
    return
  }
  const rtl = ownerWindow(el).getComputedStyle(el).direction === 'rtl'
  el.scrollLeft = rtl ? -el.scrollWidth : el.scrollWidth
}

/** The tags of the parts a renderer renders (`scripts/ui/gen-parts.ts`). */
export const calendarHeatmapTags = {
  root: 'div',
  viewport: 'div',
  grid: 'table',
  caption: 'caption',
  gridHeader: 'thead',
  gridBody: 'tbody',
  gridRow: 'tr',
  monthHeader: 'th',
  weekdayHeader: 'th',
  cornerCell: 'td',
  cell: 'td',
  legend: 'div',
  legendItem: 'span',
  activeDay: 'div',
  status: 'span',
} as const

/**
 * CalendarHeatmap: a range of days in week columns, each day's value mapped to a level, as a
 * primitive. The renderer renders `status` (with `calendarHeatmapStatus(...)` as its text) as the
 * Root's last child while `selectionMode` is `'range'`. A Grid's function child gets
 * `getCalendarHeatmapGridData(...)`; a Cell takes its `date`, a MonthHeader its `month`, a
 * WeekdayHeader its `weekday` and a LegendItem its `level`.
 */
export const calendarHeatmapPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'calendar-heatmap',
  options: /* @__PURE__ */ defineOptions({
    data: /* @__PURE__ */ opt.value<CalendarHeatmapData>({
      default: {},
      doc: 'The value of each day, keyed by its date `YYYY-MM-DD`.',
    }),
    start: /* @__PURE__ */ opt.string({
      doc: 'The first day shown. The day after `end` one year earlier when not given.',
    }),
    end: /* @__PURE__ */ opt.string({ doc: 'The last day shown. Today when not given.' }),
    today: /* @__PURE__ */ opt.string({ doc: 'The date of today.' }),
    timeZone: /* @__PURE__ */ opt.string({
      doc: 'The time zone that decides what today is, when `today` is not given.',
    }),
    locale: /* @__PURE__ */ opt.string({
      default: CALENDAR_HEATMAP_DEFAULTS.locale,
      doc: 'The BCP 47 locale of the names, the numbers and the first day of the week.',
    }),
    firstDayOfWeek: /* @__PURE__ */ opt.number({
      doc: "The first day of the week, 0 (Sunday) to 6 (Saturday). The locale's when not given.",
    }),
    orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
      default: CALENDAR_HEATMAP_DEFAULTS.orientation,
      doc: 'Weeks as columns (`horizontal`) or as rows (`vertical`).',
    }),
    levels: /* @__PURE__ */ opt.number({
      default: CALENDAR_HEATMAP_DEFAULTS.levels,
      doc: 'The number of levels the values map to, level 0 included. At least 2.',
    }),
    getLevel: /* @__PURE__ */ opt.callback<CalendarHeatmapGetLevel>({
      doc: "Maps a day's value to its level, replacing the linear mapping to the largest value.",
    }),
    getAriaValueText: /* @__PURE__ */ opt.callback<CalendarHeatmapGetAriaValueText>({
      doc: "The text of a day's value in its name. The value in the locale's format when not given.",
    }),
    selectionMode: /* @__PURE__ */ opt.enum(['none', 'single', 'range'] as const, {
      default: CALENDAR_HEATMAP_DEFAULTS.selectionMode,
      doc: 'Whether a day or a range of days can be selected.',
    }),
    value: /* @__PURE__ */ opt.value<CalendarHeatmapValue, ChangeReason>({
      controlled: true,
      default: null,
      reasons: [REASONS.pointer, REASONS.keyboard],
      doc: 'The selected day, or the selected range with `selectionMode="range"`. Use when controlled.',
    }),
    highlightedDate: /* @__PURE__ */ opt.value<string | null | undefined>({
      doc: 'The day that holds the tab stop, and focus while focus is in the grid.',
    }),
    onHighlightChange: /* @__PURE__ */ opt.callback<(date: DateString | null) => void>({
      doc: 'Event handler called when the focused day changes; `null` when focus leaves the grid.',
    }),
    labels: /* @__PURE__ */ opt.value<Partial<CalendarHeatmapLabels> | undefined>({
      doc: 'The texts the heatmap adds.',
    }),
    /** The renderer's text direction: `rtl` runs the weeks right to left and swaps the arrow keys. */
    direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, {
      default: 'ltr',
      internal: true,
    }),
  }),
  state: () => ({
    revision: 0,
    hover: 0,
    hydrated: false,
    captioned: 0,
    legend: {} as Readonly<Record<number, string>>,
    box: {} as CalendarHeatmapBox,
  }),
  client: () => ({ hydrated: true }),
  api: (context): CalendarHeatmapApi => {
    const { instance } = context
    const view = () =>
      [
        instance.state as unknown as CalendarHeatmapState,
        instance.options as unknown as CalendarHeatmapOptions,
      ] as const
    const box = view()[0].box
    paramsOf(...view())
    const controller = controllerOf(box)
    box.commit = (value, reason, event) => {
      context.change('value', value as never, {
        reason: reason as never,
        event,
        shared: createCalendarChangeDetails(reason, event) as never,
      })
    }
    box.highlight = (date) => view()[1].onHighlightChange?.(date)
    let end: string | null | undefined
    let highlighted = view()[1].highlightedDate
    controller.highlightDate(highlighted)
    controller.onUpdate = () => context.set('revision' as never, (view()[0].revision + 1) as never)
    controller.onHover = () => context.set('hover' as never, (view()[0].hover + 1) as never)
    const stop = instance.watch((tracker) => {
      const { state, options } = instance.view(tracker)
      const next = calendarHeatmapModel(state, options).range?.end
      if (next !== end) {
        end = next
        box.scroll?.()
      }
      const date = (options as unknown as CalendarHeatmapOptions).highlightedDate
      if (date !== highlighted) {
        highlighted = date
        controller.highlightDate(date)
      }
    })
    context.own(() => {
      stop()
      controller.dispose()
    })
    return {
      controller,
      countCaption() {
        context.set('captioned' as never, (view()[0].captioned + 1) as never)
        return () => context.set('captioned' as never, Math.max(0, view()[0].captioned - 1) as never)
      },
      registerLegendItem(level, id) {
        context.set('legend' as never, { ...view()[0].legend, [level]: id } as never)
        return () => {
          const { legend } = view()[0]
          if (legend[level] !== id) return
          const next = { ...legend }
          delete next[level]
          context.set('legend' as never, next as never)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-orientation': (_, options) => (options as CalendarHeatmapOptions).orientation,
        'data-selection-mode': (_, options) => (options as CalendarHeatmapOptions).selectionMode,
        'data-empty': (state, options) =>
          flag(calendarHeatmapModel(state, options).stats.count === 0),
      },
      state: (state, options) => getCalendarHeatmapState(state, options),
    }),
    viewport: slot({
      attrs: {
        'data-orientation': (_, options) => (options as CalendarHeatmapOptions).orientation,
      },
      bind: (el, part) => {
        const { box } = part.state as CalendarHeatmapState
        const win = ownerWindow(el)
        let frame = 0
        const scroll = () => {
          win.cancelAnimationFrame(frame)
          frame = win.requestAnimationFrame(() =>
            scrollToEnd(el as HTMLElement, (part.options as CalendarHeatmapOptions).orientation),
          )
        }
        box.scroll = scroll
        scroll()
        return () => {
          win.cancelAnimationFrame(frame)
          if (box.scroll === scroll) box.scroll = undefined
        }
      },
    }),
    grid: slot({
      attrs: {
        grid: /* @__PURE__ */ names(['role', 'aria-multiselectable'], (state, options) =>
          getCalendarHeatmapGridAriaProps(calendarHeatmapModel(state, options)),
        ),
        'aria-labelledby': /* @__PURE__ */ ref(
          'caption',
          undefined,
          (state) => (state as unknown as CalendarHeatmapState).captioned > 0,
        ),
        'aria-label': (state, options) =>
          (state as unknown as CalendarHeatmapState).captioned > 0
            ? undefined
            : getCalendarHeatmapGridLabel(calendarHeatmapModel(state, options)),
        'data-orientation': (_, options) => (options as CalendarHeatmapOptions).orientation,
      },
      on: {
        keydown(event, { api }) {
          ;(api as CalendarHeatmapApi).controller.onKeyDown(event as never)
        },
        focusout(event, { el, api }) {
          if (contains(el, (event as FocusEvent).relatedTarget as Element | null)) return
          ;(api as CalendarHeatmapApi).controller.onBlur()
        },
        pointerleave(_, { api }) {
          ;(api as CalendarHeatmapApi).controller.onCellHover(null)
        },
      },
      bind: (el, part) => {
        const { controller } = part.api as CalendarHeatmapApi
        controller.setGrid(el as HTMLElement)
        return () => controller.setGrid(null)
      },
      state: (_, options) => ({ orientation: (options as CalendarHeatmapOptions).orientation }),
    }),
    caption: slot({
      bind: (_, part) => (part.api as CalendarHeatmapApi).countCaption(),
    }),
    gridHeader: slot(plainSlot()),
    gridBody: slot(plainSlot()),
    gridRow: slot(plainSlot()),
    monthHeader: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        month: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The month of the header, `YYYY-MM`: a month of the grid data\'s `months`.',
        }),
      },
      attrs: {
        monthHeader: /* @__PURE__ */ names(
          ['scope', 'colspan', 'rowspan', 'abbr', 'aria-label', 'data-month'],
          (state, options, props) =>
            getCalendarHeatmapMonthHeaderAttributes(
              calendarHeatmapModel(state, options),
              (props as { month?: string }).month,
            ),
        ),
      },
      state: (_, __, props) => ({ month: (props as { month: string }).month }),
    }),
    weekdayHeader: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        weekday: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The weekday of the header: 0 is Sunday, 6 is Saturday.',
        }),
      },
      attrs: {
        weekdayHeader: /* @__PURE__ */ names(
          ['scope', 'abbr', 'aria-label', 'data-weekday', 'data-weekend'],
          (state, options, props) =>
            getCalendarHeatmapWeekdayHeaderAttributes(
              calendarHeatmapModel(state, options),
              (props as { weekday?: number }).weekday,
            ),
        ),
      },
      state: (state, options, props) => {
        const { weekday } = props as { weekday: number }
        return {
          weekday,
          weekend: calendarHeatmapModel(state, options).calendar.weekend.includes(weekday as never),
        }
      },
    }),
    cornerCell: slot({}),
    cell: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        date: /* @__PURE__ */ opt.string({
          required: true,
          doc: 'The date of the cell, `YYYY-MM-DD`: a day of the grid data\'s `rows`.',
        }),
      },
      attrs: {
        cell: /* @__PURE__ */ names(CELL_NAMES, (state, options, props) => {
          const { model, day } = cellDay(state, options, props as CellProps)
          return getCalendarHeatmapCellAttributes(model, day)
        }),
        // A reference that only declares the LegendItems as id targets, so every renderer renders
        // their ids: `ref` keys by state, and a Cell's level comes from its props.
        'aria-describedby': /* @__PURE__ */ ref(
          'legendItem',
          undefined,
          () => false,
          (state, options, props) => {
            const { date } = props as CellProps
            if (!isValidDate(date)) return undefined
            const model = calendarHeatmapModel(state, options)
            if (!model.range || date < model.range.start || date > model.range.end) return undefined
            const { level } = getCalendarHeatmapDayLevel(model, date)
            return (state as unknown as CalendarHeatmapState).legend[level]
          },
        ),
      },
      on: {
        click(event, { api, props }) {
          const { date } = props as CellProps
          if (!isValidDate(date)) return
          ;(api as CalendarHeatmapApi).controller.press(date, event, REASONS.pointer)
        },
        focus(_, { api, props, state, options }) {
          const { date } = props as CellProps
          if (!isValidDate(date) || cellDay(state, options, props as CellProps).day.padding) return
          ;(api as CalendarHeatmapApi).controller.onCellFocus(date)
        },
        pointerenter(_, { api, props, state, options }) {
          const { date } = props as CellProps
          const padding = !isValidDate(date) || cellDay(state, options, props as CellProps).day.padding
          ;(api as CalendarHeatmapApi).controller.onCellHover(padding ? null : (date as DateString))
        },
      },
      bind: (_, part) => checkLevel(part),
      state: (state, options, props): CalendarHeatmapCellState =>
        getCalendarHeatmapCellState(cellDay(state, options, props as CellProps).day),
    }),
    legend: slot({}),
    legendItem: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        level: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The level of the item, 0 to `levels - 1`.',
        }),
      },
      attrs: {
        'data-level': (_, __, props) => {
          const { level } = props as { level?: number }
          return typeof level === 'number' ? String(level) : undefined
        },
      },
      bind: (el, part) => {
        let level: number | undefined
        let id = ''
        let release: (() => void) | undefined
        const sync = () => {
          const next = (part.props as { level?: number }).level
          if (next === level && el.id === id) return
          release?.()
          level = next
          id = el.id
          release =
            typeof level === 'number' && id
              ? (part.api as CalendarHeatmapApi).registerLegendItem(level, id)
              : undefined
        }
        sync()
        // A renderer may write the generated id after it binds the part.
        let live = true
        queueMicrotask(() => live && sync())
        const stop = part.watchProps?.(sync)
        return () => {
          live = false
          stop?.()
          release?.()
        }
      },
      state: (_, __, props) => ({ level: (props as { level: number }).level }),
    }),
    activeDay: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-empty': (state, options) => flag(getCalendarHeatmapActiveDayData(state, options) === null),
      },
      state: (state, options) => ({ day: getCalendarHeatmapActiveDayData(state, options) }),
    }),
    status: slot({
      attrs: { role: 'status', style: statusStyle },
      present: (_, options) => (options as CalendarHeatmapOptions).selectionMode === 'range',
    }),
  }),
})

/** A development warning when `getLevel` returned a level outside `0..levels - 1`. */
function checkLevel(part: PartContext) {
  if (process.env.NODE_ENV === 'production') return undefined
  const run = () => {
    const { date } = part.props as CellProps
    if (!isValidDate(date)) return
    const model = calendarHeatmapModel(part.state, part.options)
    const { value, clamped } = getCalendarHeatmapDayLevel(model, date)
    if (clamped && value !== null) {
      const raw = model.getLevel?.(value, { max: model.stats.max, levels: model.levels })
      warn(
        CALENDAR_HEATMAP_WARNINGS.getLevel
          .replace('{level}', String(raw))
          .replace('{value}', String(value))
          .replace('{top}', String(model.levels - 1)),
      )
    }
  }
  run()
  return part.watchProps?.(run)
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
/**
 * The tree of the CalendarHeatmap: a first quarter in a Viewport, its Grid from the layout (a
 * header row of month headers and a row per weekday, or for `vertical` a header row of weekdays
 * and a row per week), a Legend of five levels and the ActiveDay.
 */
export const calendarHeatmapTree: PartTree = {
  component: 'CalendarHeatmap',
  root: {
    part: 'Root',
    options: true,
    props: {
      locale: 'en-US',
      start: '2026-01-01',
      end: '2026-03-31',
      today: '2026-03-10',
      data: { '2026-01-05': 3, '2026-02-10': 9, '2026-03-04': 1, '2026-03-10': 6 },
    },
    bind: { value: 'value' },
    handlers: { onValueChange: 'value?' },
    children: [
      {
        part: 'Viewport',
        children: [
          {
            part: 'Grid',
            fn: { args: ['$layout'] },
            children: [
              {
                part: 'GridHeader',
                children: [
                  {
                    part: 'GridRow',
                    children: [
                      { part: 'CornerCell' },
                      {
                        part: 'MonthHeader',
                        each: ['$layout.months'],
                        as: '$month',
                        when: '$layout.orientation=horizontal',
                        bind: { month: '$month.month' },
                      },
                      {
                        part: 'WeekdayHeader',
                        each: ['$layout.weekdays'],
                        as: '$weekday',
                        when: '$layout.orientation=vertical',
                        bind: { weekday: '$weekday.weekday' },
                      },
                    ],
                  },
                ],
              },
              {
                part: 'GridBody',
                children: [
                  {
                    part: 'GridRow',
                    each: ['$layout.rows'],
                    as: '$row',
                    children: [
                      {
                        part: 'WeekdayHeader',
                        when: '$row.weekday',
                        bind: { weekday: '$row.weekday.weekday' },
                      },
                      {
                        part: 'MonthHeader',
                        when: '$row.month',
                        bind: { month: '$row.month.month' },
                      },
                      {
                        part: 'Cell',
                        each: ['$row.days'],
                        as: '$day',
                        bind: { date: '$day.date' },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        part: 'Legend',
        children: [{ part: 'LegendItem', repeat: 5, bind: { level: '$index' } }],
      },
      { part: 'ActiveDay' },
    ],
  },
}

export const calendarHeatmapSamples = {
  value: [null, '2026-03-04'],
}

