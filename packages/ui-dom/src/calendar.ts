import {
  REASONS,
  createChangeEventDetails,
  formatMonthCell,
  getCalendarAriaProps,
  getCalendarCellAriaProps,
  getCalendarDayState,
  getCalendarFieldValue,
  getCalendarFocusTarget,
  getCalendarFormEntries,
  getCalendarGrid,
  getCalendarGridAriaProps,
  getCalendarHeaderCellAriaProps,
  getCalendarHeading,
  getCalendarMonthGrid,
  getCalendarNavigationPress,
  getCalendarNavLabel,
  getCalendarNextView,
  getCalendarPage,
  getCalendarPageForValue,
  getCalendarPeriodCellAriaProps,
  getCalendarPeriodState,
  getCalendarPress,
  getCalendarStatusMessage,
  getCalendarViewTriggerLabel,
  getCalendarYearGrid,
  getDaysInMonth,
  isCalendarFilled,
  isCalendarMonthVisible,
  isCalendarNavigationKey,
  isCalendarPeriodDisabled,
  isCalendarPeriodInBounds,
  isCalendarPeriodVisible,
  isCalendarUnitValue,
  isValidDate,
  compareDates,
  formatDate,
  getCalendarSelectedDates,
  getMonthOf,
  parseDate,
  parseMonth,
  parseYear,
  readCalendarUnitValue,
  resolveCalendarModel,
  toAsciiDigits,
  toCalendarUnit,
  INERT_CALENDAR_CELL_PART_STATE,
  INERT_CALENDAR_PERIOD_PART_STATE,
  getCalendarDayCellPartState,
  getCalendarPeriodCellPartState,
  getCalendarPeriodPartState,
  getCalendarPeriodText,
} from '@hamur/ui-core'
import type {
  CalendarCellPartState,
  CalendarPeriodPartState,
  CalendarChangeReason,
  CalendarDayState,
  CalendarGrid,
  CalendarInput,
  CalendarInteraction,
  CalendarMode,
  CalendarModel,
  CalendarMonthGridData,
  CalendarPageChange,
  CalendarPeriodState,
  CalendarUnit,
  CalendarValue,
  CalendarView,
  CalendarYearGridData,
  DateRange,
  DateString,
  TimeString,
  MonthString,
  Props,
  YearString,
} from '@hamur/ui-core'
import { closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { FormReset } from './form-reset'
import { Timeout } from './popups/timeout'
import { Typeahead } from './popups/typeahead'

/** Why the visible month changes: a press, a key, or the application (`highlightedDate`). */
export type CalendarMonthChangeReason = CalendarChangeReason | 'none'

export interface CalendarControllerParams extends CalendarInput {
  /** Reports a new value; the adapter builds the event details and commits unless canceled. */
  commit(value: CalendarValue, reason: CalendarChangeReason, event: Event): void
  /**
   * Asks for another first visible month. The adapter builds the event details, calls
   * `onVisibleMonthChange` and sets its state unless canceled; returns `false` when canceled.
   */
  setVisibleMonth(month: MonthString, reason: CalendarMonthChangeReason, event: Event): boolean
  /** Asks for another first visible year (month and year calendars); `false` when canceled. */
  setVisibleYear?:
    | ((year: YearString, reason: CalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  /** Asks for another view; `false` when canceled. */
  setView?:
    | ((view: CalendarView, reason: CalendarMonthChangeReason, event: Event) => boolean)
    | undefined
  /** The value cell that has focus changed; `null` when focus left the calendar. */
  onHighlightChange?: ((date: any) => void) | undefined
  /** The public name the development warnings use: `Calendar`, `MonthCalendar`, ... */
  componentName?: string | undefined
  /** A controlled `value` without `onValueChange` on a root that is not read only. */
  valueWithoutHandler?: boolean | undefined
  /** The form of a month or year root's hidden input was reset. */
  onFormReset?: ((event: Event) => void) | undefined
}

/** A keyboard event as the adapters hand it over: native, or a wrapper with `nativeEvent`. */
export interface CalendarKeyboardEvent {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
  nativeEvent?: Event | undefined
  preventDefault(): void
  stopPropagation(): void
}

/** The date of today in a time zone (the runtime's when missing). Reads the clock: call it after mount. */
export function getTodayDate(timeZone?: string): DateString {
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  }
  const parts = formatter.formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '01'
  return `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}` as DateString
}

/** The wall-clock time now, `HH:MM`, in the runtime's time zone. Reads the clock: call it after mount. */
export function getCurrentTime(): TimeString {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` as TimeString
}

const CELL_SELECTOR = '[role="gridcell"][data-value]:not([aria-hidden])'

const TYPEAHEAD_RESET_MS = 500

interface PendingFocus {
  /** The cell to focus, `null` for the grid's tab stop. */
  value: string | null
  view: CalendarView
  /** Focus the tab stop when the cell is not shown (a navigation press). */
  fallback: boolean
}

/**
 * The selection, keyboard and focus logic of Calendar, RangeCalendar and the month and year
 * calendars that does not depend on a framework. Roving focus is a single tab stop held by the
 * model (`tabStop`, `navTabStop`); the controller moves DOM focus, changes the visible page when a
 * target is outside it, keeps the pending anchor of a range and the pointer's preview, the view's
 * typeahead and the page of a navigation year view. The adapter owns the value, the visible month
 * or year and the view (controlled or not) and tells the controller through `getParams`.
 *
 * Every state change calls `onUpdate`, the adapter's signal to render again.
 */
export class CalendarController {
  private interaction: CalendarInteraction = {
    anchor: null,
    hovered: null,
    activeDate: null,
    focusedDate: null,
    status: '',
    navActive: null,
    navFocused: null,
    yearPage: null,
  }
  private pendingFocus: PendingFocus | null = null
  private cache: {
    params: CalendarControllerParams
    interaction: CalendarInteraction
    model: CalendarModel
  } | null = null
  private root: HTMLElement | null = null
  private lastView: CalendarView | null = null
  private typeaheadList: string[] = []
  private typeaheadValues: string[] = []
  private typeaheadActive = -1
  private typeahead = new Typeahead(
    () => ({
      store: { select: () => null },
      open: false,
      listRef: { current: this.typeaheadList },
      elementsRef: undefined,
      activeIndex: this.typeaheadActive,
      selectedIndex: null,
      disabledIndices: (index: number) => {
        const model = this.model()
        return isCalendarPeriodDisabled(model, model.view, this.typeaheadValues[index])
      },
      onMatch: (index: number, event: any) => {
        this.moveTo(this.typeaheadValues[index], 'keyboard', event.nativeEvent ?? event)
      },
      onTyping: undefined,
      resetMs: TYPEAHEAD_RESET_MS,
    }),
    -1,
  )
  private yearDigits = ''
  private yearTimeout = new Timeout()
  private readonly formReset = new FormReset((event) => this.getParams().onFormReset?.(event))

  /** Called after the interaction state changed. */
  onUpdate: (() => void) | undefined

  constructor(private readonly getParams: () => CalendarControllerParams) {}

  setRoot(element: HTMLElement | null) {
    this.root = element
  }

  /** The resolved model of the current params and interaction state. */
  model(): CalendarModel {
    const params = this.getParams()
    const view = params.view ?? params.unit ?? 'day'
    if (this.lastView !== null && this.lastView !== view) {
      this.interaction = {
        ...this.interaction,
        hovered: null,
        focusedDate: null,
        navActive: null,
        navFocused: null,
        yearPage: null,
      }
    }
    this.lastView = view
    if (this.cache && this.cache.params === params && this.cache.interaction === this.interaction) {
      return this.cache.model
    }
    const model = resolveCalendarModel(params, this.interaction)
    const focused = model.view === model.unit ? model.focusedDate : model.navFocused
    // Removing the old page can blur its cell before the new page binds.
    if (!this.pendingFocus && focused && !isCalendarPeriodVisible(model, model.view, focused)) {
      const value = model.view === model.unit ? model.tabStop : model.navTabStop
      this.pendingFocus = { value, view: model.view, fallback: true }
    }
    if (process.env.NODE_ENV !== 'production') {
      checkCalendarInput(params, model)
    }
    this.cache = { params, interaction: this.interaction, model }
    return model
  }

  getGrid(offset = 0): CalendarGrid {
    return getCalendarGrid(this.model(), offset)
  }

  getMonthGrid(offset = 0): CalendarMonthGridData {
    return getCalendarMonthGrid(this.model(), offset)
  }

  getYearGrid(offset = 0): CalendarYearGridData {
    return getCalendarYearGrid(this.model(), offset)
  }

  getDayState(date: DateString, gridMonth: string | null | undefined): CalendarDayState {
    return getCalendarDayState(this.model(), date, gridMonth)
  }

  getPeriodState(unit: CalendarUnit, value: string): CalendarPeriodState {
    return getCalendarPeriodState(this.model(), unit, value)
  }

  private update(next: Partial<CalendarInteraction>) {
    this.interaction = { ...this.interaction, ...next }
    this.onUpdate?.()
  }

  private findCell(value: string): HTMLElement | null {
    if (!this.root) {
      return null
    }
    for (const element of this.root.querySelectorAll<HTMLElement>(CELL_SELECTOR)) {
      if (element.getAttribute('data-value') === value) {
        return element
      }
    }
    return null
  }

  /** The value of the shown view's cell an event happened in. */
  private getCellValue(target: EventTarget | null): string | null {
    const cell = closest(target as Node | null, CELL_SELECTOR)
    const value = cell?.getAttribute('data-value')
    return isCalendarUnitValue(this.model().view, value) ? value : null
  }

  /**
   * Call after the calendar rendered: focuses the cell a keyboard move or a navigation press asked
   * for when it needed another page or view. A move whose page never appeared (a canceled change)
   * is dropped.
   */
  flushFocus() {
    const pending = this.pendingFocus
    const model = this.model()
    if (!pending) {
      const focused = model.view === model.unit ? model.focusedDate : model.navFocused
      if (focused && isCalendarPeriodDisabled(model, model.view, focused)) {
        const target = model.view === model.unit ? model.tabStop : model.navTabStop
        if (target) this.findCell(target)?.focus()
      }
      return
    }
    this.pendingFocus = null
    if (model.view !== pending.view) {
      return
    }
    if (pending.value != null && isCalendarPeriodVisible(model, model.view, pending.value)) {
      const value = pending.value
      const cell = this.findCell(value)
      if (cell) cell.focus()
      else if (pending.fallback) queueMicrotask(() => this.findCell(value)?.focus())
      return
    }
    if (pending.fallback) {
      this.root?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')?.focus()
    }
  }

  private focusCell(value: string) {
    const element = this.findCell(value)
    if (element) {
      element.focus()
    } else {
      this.pendingFocus = { value, view: this.model().view, fallback: false }
    }
  }

  private setActive(value: string) {
    if (this.model().view === this.model().unit) {
      this.update({ activeDate: value })
    } else {
      this.update({ navActive: value })
    }
  }

  private applyPage(change: CalendarPageChange, reason: CalendarMonthChangeReason, event: Event) {
    const params = this.getParams()
    if (change.kind === 'month') {
      return params.setVisibleMonth(change.value, reason, event)
    }
    if (change.kind === 'year') {
      return params.setVisibleYear?.(change.value, reason, event) ?? false
    }
    this.update({ yearPage: change.value })
    return true
  }

  /** Moves focus to a cell of the shown view, changing the page first when it is not shown. */
  private moveTo(value: string, reason: CalendarMonthChangeReason, event: Event) {
    const model = this.model()
    const change = getCalendarPageForValue(model, value)
    if (!change) {
      this.setActive(value)
      this.focusCell(value)
      return
    }
    if (this.applyPage(change, reason, event)) {
      this.pendingFocus = { value, view: model.view, fallback: false }
      this.setActive(value)
    }
  }

  /** Moves focus to `date` when focus is inside the calendar (`highlightedDate`). */
  highlightDate(date: string | null | undefined) {
    const model = this.model()
    if (!date || !isCalendarUnitValue(model.unit, date)) {
      return
    }
    if (model.activeDate !== date) {
      this.update({ activeDate: date })
    }
    if (model.view === model.unit && model.focusedDate != null && model.focusedDate !== date) {
      this.moveTo(date, 'none', new Event('base-ui'))
    }
  }

  onKeyDown = (event: CalendarKeyboardEvent) => {
    const native = event.nativeEvent ?? (event as unknown as Event)
    const model = this.model()
    if (event.key === 'Escape') {
      if (model.anchor) {
        event.preventDefault()
        event.stopPropagation()
        this.update({
          anchor: null,
          hovered: null,
          status: getCalendarStatusMessage(model, { type: 'cancel' }),
        })
      }
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      // The gridcell is not a button: Enter and Space press it.
      const value = this.getCellValue(event.target)
      if (value && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        if (model.view === model.unit) {
          this.pressDay(value as DateString, native, 'keyboard')
        } else {
          this.pressNavigation(value, native, 'keyboard')
        }
      }
      return
    }
    if (isCalendarNavigationKey(event.key)) {
      const edge = event.key === 'Home' || event.key === 'End'
      if (event.altKey || event.metaKey || (event.ctrlKey && !edge)) {
        return
      }
      const from = this.getCellValue(event.target)
      if (!from) {
        return
      }
      event.preventDefault()
      if (this.interaction.hovered) {
        this.update({ hovered: null })
      }
      const target = getCalendarFocusTarget(
        model,
        from as DateString,
        event.key,
        event.shiftKey,
        event.ctrlKey,
      )
      if (target) {
        this.moveTo(target, 'keyboard', native)
      }
      return
    }
    if (model.view !== 'day') {
      const from = this.getCellValue(event.target)
      if (from) {
        this.typeAhead(model, from, event)
      }
    }
  }

  private typeAhead(model: CalendarModel, from: string, event: CalendarKeyboardEvent) {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    if (model.view === 'year') {
      const digit = toAsciiDigits(event.key)
      if (!/^\d$/.test(digit)) {
        return
      }
      this.yearDigits += digit
      const last = getCalendarYearGrid(model).last
      if (this.yearDigits.length < Math.max(last.length, 4)) {
        this.yearTimeout.start(TYPEAHEAD_RESET_MS, () => {
          this.yearDigits = ''
        })
        return
      }
      const year = Number(this.yearDigits)
      this.yearDigits = ''
      this.yearTimeout.clear()
      const target = readCalendarUnitValue('year', year)
      if (target && !isCalendarPeriodDisabled(model, 'year', target)) {
        this.moveTo(target, 'keyboard', event.nativeEvent ?? (event as unknown as Event))
      }
      return
    }
    const months = getCalendarMonthGrid(model).rows.flat()
    const count = model.unit === 'month' ? model.visibleYears : 1
    const values: string[] = []
    const names: string[] = []
    for (let offset = 0; offset < count; offset += 1) {
      const entries = offset === 0 ? months : getCalendarMonthGrid(model, offset).rows.flat()
      for (const entry of entries) {
        values.push(entry.month)
        names.push(
          toAsciiDigits(formatMonthCell(model.locale, entry.month, 'long')).toLocaleLowerCase(
            model.locale,
          ),
        )
      }
    }
    this.typeaheadValues = values
    this.typeaheadList = names
    this.typeaheadActive = values.indexOf(from)
    const key = toAsciiDigits(event.key).toLocaleLowerCase(model.locale)
    this.typeahead.onKeyDown({
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      nativeEvent: event.nativeEvent ?? event,
      preventDefault: () => event.preventDefault(),
      stopPropagation: () => event.stopPropagation(),
    })
  }

  /** A value cell was pressed: a click (`pointer`) or Enter and Space on it (`keyboard`). */
  pressDay(date: DateString, event: Event, reason: CalendarChangeReason) {
    const model = this.model()
    const press = getCalendarPress(model, date)
    if (!press) {
      return
    }
    const status = !press.commit
      ? getCalendarStatusMessage(model, { type: 'start', date })
      : model.mode === 'range'
        ? getCalendarStatusMessage(model, { type: 'commit', value: press.value as DateRange })
        : this.interaction.status
    this.update({ anchor: press.anchor, hovered: null, activeDate: date, status })
    if (press.commit) {
      this.getParams().commit(press.value ?? null, reason, event)
    }
    if (model.unit === 'day' && !isCalendarMonthVisible(model, date)) {
      const change = getCalendarPageForValue(model, date)
      if (change) {
        this.pendingFocus = { value: date, view: 'day', fallback: false }
        this.applyPage(change, reason, event)
      }
    }
  }

  /**
   * A navigation cell was pressed (row 38 of the record): the period it names is shown, then the
   * finer view, with focus moved into it once it has rendered. No value changes.
   */
  pressNavigation(value: string, event: Event, reason: CalendarChangeReason) {
    const model = this.model()
    const press = getCalendarNavigationPress(model, value)
    if (!press) {
      return
    }
    const params = this.getParams()
    if (this.interaction.hovered) {
      this.update({ hovered: null })
    }
    if (press.visibleMonth) {
      const shown = model.visibleMonth ? getMonthOf(model.visibleMonth) : null
      if (press.visibleMonth !== shown) {
        params.setVisibleMonth(press.visibleMonth, reason, event)
      }
    } else if (press.visibleYear && press.visibleYear !== model.visibleYear) {
      params.setVisibleYear?.(press.visibleYear, reason, event)
    }
    const target = this.getNavigationFocusTarget(model, press.view, press)
    if (!this.requestView(press.view, reason, event)) {
      return
    }
    if (target != null) {
      this.update(press.view === model.unit ? { activeDate: target } : { navActive: target })
    }
    this.pendingFocus = { value: target, view: press.view, fallback: true }
  }

  /** The cell a navigation press focuses in the finer view (row 43), `null` for its tab stop. */
  private getNavigationFocusTarget(
    model: CalendarModel,
    view: CalendarView,
    press: { visibleMonth?: MonthString | undefined; visibleYear?: YearString | undefined },
  ): string | null {
    if (view === 'day' && press.visibleMonth) {
      const active = parseDate(model.activeDate)
      const month = parseMonth(press.visibleMonth)
      if (!active || !month) {
        return null
      }
      const date = formatDate({
        ...month,
        day: Math.min(active.day, getDaysInMonth(month.year, month.month)),
      })
      return isCalendarPeriodDisabled(model, 'day', date) ? null : date
    }
    if (view === 'month' && model.unit === 'month' && press.visibleYear) {
      const year = parseYear(press.visibleYear)
      const source =
        model.activeDate ??
        model.dates[0] ??
        model.range?.start ??
        model.anchor ??
        model.today ??
        null
      const number = source ? (parseMonth(source)?.month ?? 1) : 1
      if (year == null) {
        return null
      }
      const month = toCalendarUnit(
        'month',
        `${press.visibleYear}-${String(number).padStart(2, '0')}`,
      )
      if (!month) {
        return null
      }
      const min = toCalendarUnit('month', model.min)
      const max = toCalendarUnit('month', model.max, 'end')
      const clamped =
        min && compareDates(month, min) < 0
          ? min
          : max && compareDates(month, max) > 0
            ? max
            : month
      return isCalendarPeriodDisabled(model, 'month', clamped) ? null : clamped
    }
    return null
  }

  private requestView(view: CalendarView, reason: CalendarMonthChangeReason, event: Event) {
    const model = this.model()
    if (view === model.view) {
      return true
    }
    return this.getParams().setView?.(view, reason, event) ?? false
  }

  /** A ViewTrigger press: the next coarser view in `views`, else the value's unit. */
  cycleView(event: Event, reason: CalendarChangeReason) {
    const model = this.model()
    const next = getCalendarNextView(model)
    if (next === model.view) {
      return
    }
    this.pendingFocus = null
    this.requestView(next, reason, event)
  }

  onDayFocus(date: DateString) {
    this.pendingFocus = null
    const changed = this.interaction.focusedDate !== date
    this.update({ activeDate: date, focusedDate: date })
    if (changed) {
      this.getParams().onHighlightChange?.(date)
    }
  }

  /** A month or year cell got focus. */
  onPeriodFocus(unit: CalendarUnit, value: string) {
    if (unit === this.model().unit) {
      this.onDayFocus(value as DateString)
      return
    }
    this.pendingFocus = null
    this.update({ navActive: value, navFocused: value })
  }

  onDayHover(date: string) {
    if (this.interaction.anchor && this.interaction.hovered !== date) {
      this.update({ hovered: date })
    }
  }

  onPointerLeave() {
    if (this.interaction.hovered) {
      this.update({ hovered: null })
    }
  }

  /** Focus left the calendar. */
  onBlur() {
    this.typeahead.sync()
    this.yearDigits = ''
    this.yearTimeout.clear()
    if (this.interaction.navFocused != null) {
      this.update({ navFocused: null })
    }
    if (this.interaction.focusedDate != null) {
      this.update({ focusedDate: null })
      this.getParams().onHighlightChange?.(null)
    }
  }

  /** Previous (`-1`) or Next (`1`): moves the shown page, or does nothing at a bound. */
  pageBy(direction: -1 | 1, event: Event, reason: CalendarChangeReason) {
    this.pendingFocus = null
    const change = getCalendarPage(this.model(), direction)
    if (change) {
      this.applyPage(change, reason, event)
    }
  }

  /** Whether Previous (`-1`) or Next (`1`) has nowhere to go. */
  isPageDisabled(direction: -1 | 1) {
    return getCalendarPage(this.model(), direction) == null
  }

  /** The name of Previous (`-1`) or Next (`1`) in the shown view. */
  getNavLabel(direction: -1 | 1) {
    return getCalendarNavLabel(this.model(), direction)
  }

  /**
   * Sets the fallback validity of a month calendar's hidden input (row 76 of the record): where
   * the browser reads `type="month"` as text, a value outside `min` and `max` gets
   * `labels.outOfRange`; elsewhere the browser's own range validity applies.
   */
  syncInputValidity(input: HTMLInputElement | null | undefined) {
    const model = this.model()
    if (!input || model.unit !== 'month' || input.type !== 'text') {
      return
    }
    const values =
      model.mode === 'range' && model.range ? [model.range.start, model.range.end] : model.dates
    const outside = values.some((value) => !isCalendarPeriodInBounds(model, 'month', value))
    input.setCustomValidity(outside ? model.labels.outOfRange : '')
  }

  /**
   * Syncs the hidden input after a render: its fallback validity (`syncInputValidity`), and for a
   * month or year root the reset of its form, which calls `onFormReset` unless it was cancelled.
   */
  syncHiddenInput(input: HTMLInputElement | null | undefined) {
    this.syncInputValidity(input)
    this.formReset.sync(this.model().unit === 'day' ? null : input)
  }

  /** The text for the range status region. */
  get status() {
    return this.interaction.status
  }

  dispose() {
    this.formReset.dispose()
    this.root = null
    this.pendingFocus = null
    this.typeahead.dispose()
    this.yearTimeout.clear()
    this.yearDigits = ''
  }
}

export interface CalendarRootPropsOptions {
  controller: CalendarController
  id: string | undefined
  labelledBy: string | undefined
  disabled: boolean
  validateOnBlur: boolean
  value: unknown
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

/** The props of the root: ARIA, the key handler and the Field's touched/focused plumbing. */
export function getCalendarRootProps(options: CalendarRootPropsOptions): Props {
  const { controller } = options
  return {
    ...getCalendarAriaProps(options),
    onKeyDown: controller.onKeyDown,
    onFocus() {
      options.setFieldFocused(true)
    },
    onBlur(event: any) {
      if (!contains(event.currentTarget, event.relatedTarget)) {
        controller.onBlur()
        options.setFieldTouched(true)
        options.setFieldFocused(false)

        if (options.validateOnBlur) {
          options.commitValidation(options.value)
        }
      }
    },
    onPointerLeave() {
      controller.onPointerLeave()
    },
  }
}

/** The id of the heading of a visible month (`offset` 0 is the first). */
export function getCalendarHeadingId(baseId: string | undefined, offset = 0) {
  return baseId ? `${baseId}-${offset}` : undefined
}

/**
 * The props of a heading. The first one is a polite live region, so a month change is announced;
 * it exists before it changes, so the first render is silent.
 */
export function getCalendarHeadingProps(id: string | undefined, offset = 0): Props {
  return {
    id,
    ...(offset === 0 ? { 'aria-live': 'polite', 'aria-atomic': true } : {}),
  }
}

/** The text of the heading of one visible month. */
export function getCalendarHeadingText(controller: CalendarController, offset = 0) {
  return getCalendarHeading(controller.model(), offset)
}

/** The props of the grid of one visible month: named by its heading, else by its own label. */
export function getCalendarGridProps(
  controller: CalendarController,
  baseHeadingId: string | undefined,
  offset = 0,
  unit: CalendarUnit = 'day',
) {
  const model = controller.model()
  return getCalendarGridAriaProps(
    model,
    getCalendarHeadingId(baseHeadingId, offset),
    getCalendarHeading(model, offset),
    unit,
  )
}

/** Whether a grid of a unit renders: only while its view is shown (row 32 of the record). */
export function isCalendarGridShown(controller: CalendarController, unit: CalendarUnit) {
  const model = controller.model()
  return model.view === unit && !(unit === 'month' && model.unit === 'year')
}

/** Whether a ViewTrigger renders: every root but a year calendar's. */
export function isCalendarViewTriggerShown(controller: CalendarController) {
  return controller.model().unit !== 'year'
}

/**
 * A Cell's unit and value (see `resolveCalendarCellUnit`, without warnings), its state and its
 * props: a day's, a month's or a year's, or inert.
 */
export function getCalendarCellPart(
  controller: CalendarController,
  cell: { date?: unknown; month?: unknown; year?: unknown },
  grid: { unit: CalendarUnit; month: string },
  componentName?: string,
): {
  resolved: { unit: CalendarUnit; value: string } | null
  state: CalendarCellPartState
  props: Props
} {
  const resolved = resolveCalendarCellUnit(cell, grid.unit, componentName, false)
  if (!resolved) {
    return { resolved, state: INERT_CALENDAR_CELL_PART_STATE, props: {} }
  }
  if (resolved.unit === 'day') {
    const day = controller.getDayState(resolved.value as DateString, grid.month)
    return {
      resolved,
      state: getCalendarDayCellPartState(day),
      props: getCalendarCellProps(controller, day),
    }
  }
  const period = controller.getPeriodState(resolved.unit, resolved.value)
  return {
    resolved,
    state: getCalendarPeriodCellPartState(period),
    props: getCalendarPeriodCellProps(controller, period),
  }
}

/**
 * A `Month` or `Year` inside a Cell: its value when the Cell is of that unit, its state, and the
 * text it shows without children (the short month, the year).
 */
export function getCalendarPeriodPart(
  controller: CalendarController,
  cell: { unit: CalendarUnit | null; value: string | null } | null | undefined,
  unit: 'month' | 'year',
): { value: string | null; state: CalendarPeriodPartState; text: string | null } {
  const value = cell?.unit === unit && cell.value ? cell.value : null
  if (value == null) {
    return { value, state: INERT_CALENDAR_PERIOD_PART_STATE, text: null }
  }
  return {
    value,
    state: getCalendarPeriodPartState(controller.getPeriodState(unit, value)),
    text: getCalendarPeriodText(controller.model().locale, unit, value),
  }
}

/**
 * The props of a month or year cell, the focus holder of its period: ARIA, the roving tab stop,
 * press (click, Enter and Space), focus and the range preview. `Month` and `Year` inside it are
 * presentational.
 */
export function getCalendarPeriodCellProps(
  controller: CalendarController,
  state: CalendarPeriodState,
): Props {
  return {
    ...getCalendarPeriodCellAriaProps(state),
    onClick(event: any) {
      const native = event.nativeEvent ?? event
      if (state.navigation) {
        controller.pressNavigation(state.value, native, 'pointer')
      } else {
        controller.pressDay(state.value as DateString, native, 'pointer')
      }
    },
    onFocus() {
      controller.onPeriodFocus(state.unit, state.value)
    },
    onPointerEnter() {
      if (!state.navigation) {
        controller.onDayHover(state.value)
      }
    },
  }
}

/**
 * The props of the ViewTrigger: a plain button named by the heading and what a press shows
 * (`November 2026, choose month`). It stays focusable when the root is disabled.
 */
export function getCalendarViewTriggerProps(options: {
  controller: CalendarController
  rootDisabled: boolean
}): Props {
  const { controller, rootDisabled } = options
  return {
    type: 'button',
    'aria-label': getCalendarViewTriggerLabel(controller.model()),
    'aria-disabled': rootDisabled || undefined,
    onClick(event: any) {
      if (rootDisabled) {
        return
      }
      controller.cycleView(
        event.nativeEvent ?? event,
        (event.detail ?? 0) === 0 ? 'keyboard' : 'pointer',
      )
    },
  }
}

/**
 * The unit and value of a Cell from its `date`, `month` or `year` prop, or `null` (a development
 * warning) when it has none or several of them, or a unit other than its grid's: such a Cell
 * renders as a plain `td`.
 */
export function resolveCalendarCellUnit(
  props: { date?: unknown; month?: unknown; year?: unknown },
  gridUnit: CalendarUnit | undefined,
  componentName = 'Calendar',
  warnings = true,
): { unit: CalendarUnit; value: string } | null {
  const given = (['date', 'month', 'year'] as const).filter((key) => props[key] != null)
  const unitOf = { date: 'day', month: 'month', year: 'year' } as const
  if (given.length !== 1) {
    if (warnings && process.env.NODE_ENV !== 'production') {
      warn(
        `${componentName}.Cell takes exactly one of \`date\`, \`month\` and \`year\`, ` +
          `received ${given.length ? given.map((key) => `\`${key}\``).join(' and ') : 'none'}. ` +
          'It renders as a plain cell that cannot be focused or pressed.',
      )
    }
    return null
  }
  const key = given[0]
  const unit = unitOf[key]
  if (gridUnit !== undefined && unit !== gridUnit) {
    if (warnings && process.env.NODE_ENV !== 'production') {
      const grid = gridUnit === 'day' ? 'Grid' : gridUnit === 'month' ? 'MonthGrid' : 'YearGrid'
      warn(
        `${componentName}.Cell with \`${key}\` is inside a ${grid}, whose cells take ` +
          `\`${gridUnit === 'day' ? 'date' : gridUnit}\`. It renders as a plain cell that cannot ` +
          'be focused or pressed.',
      )
    }
    return null
  }
  return { unit, value: String(props[key]) }
}

/** Warns (development only) about a month or year part placed in a root that cannot show it. */
export function checkCalendarPart(
  part: 'MonthGrid' | 'ViewTrigger',
  rootUnit: CalendarUnit,
  componentName: string,
) {
  if (rootUnit !== 'year') {
    return true
  }
  if (process.env.NODE_ENV !== 'production') {
    warn(
      `A ${part} is inside a ${componentName}, which shows years only, so it renders nothing. ` +
        'Remove it, or use a MonthCalendar to choose a month.',
    )
  }
  return false
}

/** The props of a header cell. */
export function getCalendarHeaderCellProps(locale: string, weekday: number): Props {
  return getCalendarHeaderCellAriaProps(locale, weekday)
}

/**
 * The props of a cell, the focus holder of a date: ARIA, the roving tab stop, press (click, Enter
 * and Space), focus and the range preview. `Day` inside it is presentational.
 */
export function getCalendarCellProps(controller: CalendarController, day: CalendarDayState): Props {
  return {
    ...getCalendarCellAriaProps(day),
    onClick(event: any) {
      if (!day.hidden) {
        controller.pressDay(day.date, event.nativeEvent ?? event, 'pointer')
      }
    },
    onFocus() {
      controller.onDayFocus(day.date)
    },
    onPointerEnter() {
      controller.onDayHover(day.date)
    },
  }
}

/** The props of the status region: range messages for a screen reader, not shown. */
export function getCalendarStatusProps(): Props {
  return { role: 'status', style: visuallyHidden }
}

/** The props of Previous and Next. They stay focusable at a bound (`aria-disabled`). */
export function getCalendarNavProps(options: {
  controller: CalendarController
  direction: -1 | 1
  label: string
  rootDisabled: boolean
}): Props {
  const { controller, direction } = options
  const atBound = controller.isPageDisabled(direction)
  return {
    type: 'button',
    'aria-label': options.label,
    'aria-disabled': atBound || options.rootDisabled || undefined,
    onClick(event: any) {
      if (atBound || options.rootDisabled) {
        return
      }
      controller.pageBy(
        direction,
        event.nativeEvent ?? event,
        (event.detail ?? 0) === 0 ? 'keyboard' : 'pointer',
      )
    },
  }
}

export interface CalendarHiddenInput {
  key: string
  id: string | undefined
  name: string | undefined
  value: string
  required: boolean
  /**
   * `date`, `month` or `number` for the native input of the unit (single and range);
   * `undefined`: the adapter's hidden-input type.
   */
  type: 'date' | 'month' | 'number' | undefined
  /** The bounds as the input's `min` and `max`, in the unit. */
  min?: string | undefined
  max?: string | undefined
  /** `1` on a year's number input. */
  step?: string | undefined
}

/**
 * What the root renders for forms. Single: a visually hidden native input of the unit
 * (`type="date"`, `type="month"` with `min` and `max`, or `type="number"` with `step="1"`, `min`
 * and `max`) with the value (an empty value submits `name=`). Range: two, `name-start` and
 * `name-end`. `multiple`: one nameless input for native `required` validation, plus `entries`,
 * one `<input type="hidden">` per value. `input` is the first of `inputs`; the Field's validation
 * binds to it. Day calendars write no `min` or `max`.
 */
export function getCalendarHiddenInputs(options: {
  mode: CalendarMode
  value: unknown
  /** The Field's name, else the `name` prop. */
  name: string | undefined
  /** The generated or given id of the root. */
  id: string | undefined
  required: boolean
  unit?: CalendarUnit | undefined
  min?: string | null | undefined
  max?: string | null | undefined
}) {
  const { mode, value, name, id, required } = options
  const unit = options.unit ?? 'day'
  const filled = isCalendarFilled(mode, value, unit)
  const dates = getCalendarSelectedDates(mode, value, unit)
  const type = unit === 'day' ? 'date' : unit === 'month' ? 'month' : 'number'
  const bound = (raw: string | null | undefined, side: 'start' | 'end') => {
    if (!raw) {
      return undefined
    }
    if (unit === 'day') {
      return raw
    }
    const converted = toCalendarUnit(unit, raw, side)
    return converted == null
      ? undefined
      : unit === 'year'
        ? String(parseYear(converted))
        : converted
  }
  const minBound = bound(options.min, 'start')
  const maxBound = bound(options.max, 'end')
  const extra = {
    ...(minBound ? { min: minBound } : {}),
    ...(maxBound ? { max: maxBound } : {}),
    ...(unit === 'year' ? { step: '1' } : {}),
  }
  let inputs: CalendarHiddenInput[]
  if (mode === 'single') {
    inputs = [
      {
        key: 'value',
        id: id && !name ? `${id}-hidden-input` : undefined,
        name,
        value: dates[0] ?? '',
        required,
        type,
        ...extra,
      },
    ]
  } else if (mode === 'range') {
    const rangeExtra = unit === 'day' ? {} : extra
    const range = dates.length ? { start: dates[0], end: dates[1] } : null
    inputs = [
      {
        key: 'start',
        id: id && !name ? `${id}-hidden-input` : undefined,
        name: name ? `${name}-start` : undefined,
        value: range?.start ?? '',
        required,
        type,
        ...rangeExtra,
      },
      {
        key: 'end',
        id: undefined,
        name: name ? `${name}-end` : undefined,
        value: range?.end ?? '',
        required,
        type,
        ...rangeExtra,
      },
    ]
  } else {
    inputs = [
      {
        key: 'value',
        id: id ? `${id}-hidden-input` : undefined,
        name: undefined,
        value: '',
        required: required && !filled,
        type: undefined,
      },
    ]
  }
  return {
    inputs,
    input: inputs[0],
    /** The second input of a range, `undefined` otherwise. */
    endInput: inputs[1],
    /** One entry per value (`multiple`) when named. */
    entries: mode === 'multiple' ? getCalendarFormEntries(mode, value, name, unit) : [],
    /** What the Field reads as the control's value. */
    fieldValue: getCalendarFieldValue(mode, value, unit),
    /** Whether the Field counts the calendar as filled. */
    filled,
  }
}

const NAME_WARNING =
  'A Calendar has no accessible name. Add `aria-label` or `aria-labelledby` to the root, ' +
  'or render it inside <Field.Root> with a <Field.Label>, so screen readers can announce it.'

/**
 * The development warning for a calendar without an accessible name. A Field.Label registers its
 * id after the first commit, so the warning waits a tick and is dropped if a name shows up.
 */
export class CalendarNameCheck {
  private timeout = new Timeout()

  constructor(private readonly message: string = NAME_WARNING) {}

  /** Call after every commit with whatever names the calendar (label id, legend id, aria-*). */
  check(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () => warn(this.message))
  }

  dispose() {
    this.timeout.clear()
  }
}

const UNIT_EXAMPLES: Record<CalendarUnit, string> = {
  day: 'an ISO 8601 date such as "2026-11-07"',
  month: 'an ISO 8601 month such as "2026-11"',
  year: 'a year of four or more digits such as "2026"',
}

/** Warns (development only) about input the calendar cannot use. `warn` reports each text once. */
function checkCalendarInput(params: CalendarControllerParams, model: CalendarModel) {
  const unit = params.unit ?? 'day'
  const name = params.componentName ?? 'Calendar'
  for (const [prop, date] of [
    ['min', params.min],
    ['max', params.max],
    ['today', params.today],
  ] as const) {
    if (date == null || date === '') {
      continue
    }
    if (unit === 'day' && !isValidDate(date)) {
      warn(
        `Calendar: \`${prop}\` must be an ISO 8601 date such as "2026-11-07", received "${date}".`,
      )
    } else if (unit !== 'day' && toCalendarUnit(unit, date) == null) {
      warn(
        `${name}: \`${prop}\` must be an ISO 8601 date, month or year such as "2026-11", ` +
          `received "${date}".`,
      )
    }
  }
  if (model.min && model.max && compareDates(model.min, model.max) > 0) {
    warn(
      unit === 'day'
        ? `Calendar: \`min\` (${model.min}) is after \`max\` (${model.max}), so no day can be chosen.`
        : `${name}: \`min\` (${model.min}) is after \`max\` (${model.max}), so no ${unit} can be chosen.`,
    )
  }
  const given =
    params.mode === 'range'
      ? params.value && typeof params.value === 'object'
        ? [(params.value as any).start, (params.value as any).end]
        : []
      : Array.isArray(params.value)
        ? params.value
        : params.value == null
          ? []
          : [params.value]
  for (const date of given) {
    if (unit === 'day') {
      if (!isValidDate(date)) {
        warn(
          `Calendar: \`value\` must hold ISO 8601 dates such as "2026-11-07", received "${date}".`,
        )
      }
    } else if (!isCalendarUnitValue(unit, date)) {
      warn(
        `${name}: \`value\` must hold exactly ${UNIT_EXAMPLES[unit]}, received ` +
          `${typeof date === 'string' ? `"${date}"` : String(date)}. ` +
          (readCalendarUnitValue(unit, date) != null
            ? 'It is read as that year.'
            : 'It is ignored.'),
      )
    }
  }
  if (params.valueWithoutHandler) {
    warn(
      `${name}: a controlled \`value\` was given without \`onValueChange\`, so the user cannot ` +
        'change it. Add `onValueChange`, set `readOnly`, or use `defaultValue`.',
    )
  }
  if (
    unit === 'day' &&
    params.view == null &&
    params.views == null &&
    params.columns == null &&
    params.yearsPerPage == null
  ) {
    return
  }
  if (params.yearsPerPage != null && model.yearsPerPage !== params.yearsPerPage) {
    warn(
      `${name}: \`yearsPerPage\` must be a positive integer, received ${String(params.yearsPerPage)}; ` +
        `${model.yearsPerPage} is used.`,
    )
  }
  const counts = model.views
    .filter((view) => view !== 'day')
    .map((view) => (view === 'month' ? 12 : model.yearsPerPage))
  if (
    params.columns != null &&
    (model.columns !== params.columns || counts.some((count) => count % model.columns !== 0))
  ) {
    warn(
      `${name}: \`columns\` must be a positive integer that divides ` +
        `${counts.length ? [...new Set(counts)].join(' and ') : '12'}, received ${String(params.columns)}; ` +
        'the last row is short.',
    )
  }
  if (Array.isArray(params.views)) {
    const invalid = params.views.filter((view) => !model.views.includes(view))
    if (!params.views.includes(unit) || invalid.length) {
      warn(
        `${name}: \`views\` must contain "${unit}" and only views it can show ` +
          `(${model.views.map((view) => `"${view}"`).join(', ')}), received ` +
          `${JSON.stringify(params.views)}.`,
      )
    }
  }
  if (params.view != null && params.view !== model.view) {
    warn(
      `${name}: \`view\` "${String(params.view)}" is not one of \`views\` ` +
        `(${model.views.map((view) => `"${view}"`).join(', ')}), so "${unit}" is shown.`,
    )
  }
}

/**
 * Runs a cancelable change of a root's visible month, visible year or view: builds the details,
 * calls `notify` (the `on*Change` handler), and `apply`s the value unless canceled. Returns
 * whether it was applied, as the controller's `setVisibleMonth`, `setVisibleYear` and `setView`
 * params do.
 */
export function runCalendarChange<Value>(
  value: Value,
  reason: CalendarMonthChangeReason,
  event: Event,
  notify:
    | ((value: Value, details: ReturnType<typeof createCalendarChangeDetails>) => void)
    | undefined,
  apply: (value: Value) => void,
): boolean {
  const details = createCalendarChangeDetails(reason, event)
  notify?.(value, details)
  if (details.isCanceled) {
    return false
  }
  apply(value)
  return true
}

/** The event details of a value or month change. */
export function createCalendarChangeDetails(reason: CalendarMonthChangeReason, event: Event) {
  return createChangeEventDetails(
    reason === 'pointer'
      ? REASONS.pointer
      : reason === 'keyboard'
        ? REASONS.keyboard
        : REASONS.none,
    event,
  )
}
