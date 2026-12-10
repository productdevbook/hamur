import {
  EMPTY_WEEK_CALENDAR_INTERACTION,
  WEEK_CALENDAR_WARNINGS,
  getWeekCalendarCalendarInput,
  getWeekCalendarGrid,
  getWeekCellState,
  getWeekFocusMonth,
  getWeekFocusTarget,
  getWeekOfValue,
  getWeekPress,
  getWeekRowState,
  getWeekStart,
  getWeekStatusMessage,
  isValidDate,
  isValidMinimalDays,
  isWeekNavigationKey,
  resolveWeekCalendarModel,
  resolveWeekCalendarRule,
  snapWeekValue,
} from '@hamur/ui-core'
import type {
  DateString,
  MonthString,
  Week,
  WeekCalendarChangeReason,
  WeekCalendarGrid,
  WeekCalendarInput,
  WeekCalendarInteraction,
  WeekCalendarModel,
  WeekCellState,
  WeekRowState,
} from '@hamur/ui-core'
import { closest, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { CalendarController, getCalendarHiddenInputs } from './calendar'
import type { CalendarControllerParams, CalendarKeyboardEvent } from './calendar'

export type WeekCalendarMonthChangeReason = WeekCalendarChangeReason | 'none'

export interface WeekCalendarControllerParams extends WeekCalendarInput {
  commit(
    value: DateString | null,
    week: Week | null,
    reason: WeekCalendarChangeReason,
    event: Event,
  ): boolean
  setVisibleMonth(month: MonthString, reason: WeekCalendarMonthChangeReason, event: Event): boolean
  onHighlightChange?: ((start: DateString | null) => void) | undefined
}

const ROW_SELECTOR = '[role="row"][data-value]'

export class WeekCalendarController {
  private interaction: WeekCalendarInteraction = EMPTY_WEEK_CALENDAR_INTERACTION
  private pendingFocus: DateString | null = null
  private root: HTMLElement | null = null
  private cache: {
    params: WeekCalendarControllerParams
    interaction: WeekCalendarInteraction
    calendar: unknown
    model: WeekCalendarModel
  } | null = null
  private calendarCache: {
    params: WeekCalendarControllerParams
    derived: CalendarControllerParams
  } | null = null

  readonly calendar: CalendarController

  onUpdate: (() => void) | undefined

  constructor(private readonly getParams: () => WeekCalendarControllerParams) {
    this.calendar = new CalendarController(() => this.getCalendarParams())
  }

  private getCalendarParams(): CalendarControllerParams {
    const params = this.getParams()
    if (this.calendarCache?.params === params) {
      return this.calendarCache.derived
    }
    const derived: CalendarControllerParams = {
      ...getWeekCalendarCalendarInput(params, resolveWeekCalendarRule(params)),
      commit() {},
      setVisibleMonth: (month, reason, event) =>
        this.getParams().setVisibleMonth(month, reason, event),
    }
    this.calendarCache = { params, derived }
    return derived
  }

  setRoot(element: HTMLElement | null) {
    this.root = element
    this.calendar.setRoot(element)
  }

  model(): WeekCalendarModel {
    const params = this.getParams()
    const calendar = this.calendar.model()
    if (
      this.cache &&
      this.cache.params === params &&
      this.cache.interaction === this.interaction &&
      this.cache.calendar === calendar
    ) {
      return this.cache.model
    }
    const model = resolveWeekCalendarModel(params, this.interaction, calendar)
    if (process.env.NODE_ENV !== 'production') {
      checkWeekCalendarInput(params, model)
    }
    this.cache = { params, interaction: this.interaction, calendar, model }
    return model
  }

  getGrid(): WeekCalendarGrid {
    return getWeekCalendarGrid(this.model())
  }

  getRowState(start: DateString): WeekRowState {
    return getWeekRowState(this.model(), start)
  }

  getCellState(date: DateString, gridMonth: string | null | undefined): WeekCellState {
    return getWeekCellState(this.model(), date, gridMonth)
  }

  private update(next: Partial<WeekCalendarInteraction>) {
    this.interaction = { ...this.interaction, ...next }
    this.onUpdate?.()
  }

  private findRow(start: DateString): HTMLElement | null {
    if (!this.root) {
      return null
    }
    for (const row of this.root.querySelectorAll<HTMLElement>(ROW_SELECTOR)) {
      if (row.getAttribute('data-value') === start) {
        return row.hasAttribute('tabindex')
          ? row
          : (row.querySelector<HTMLElement>('[tabindex]') ?? row)
      }
    }
    return null
  }

  private getRowStart(target: EventTarget | null): DateString | null {
    const row = closest(target as Node | null, ROW_SELECTOR)
    if (!row || (this.root && !contains(this.root, row))) {
      return null
    }
    const start = row.getAttribute('data-value')
    return isValidDate(start) ? start : null
  }

  flushFocus() {
    const start = this.pendingFocus
    if (!start) {
      return
    }
    this.pendingFocus = null
    if (!this.model().rows.includes(start)) {
      return
    }
    this.findRow(start)?.focus()
  }

  private moveTo(
    start: DateString,
    month: MonthString | null,
    reason: WeekCalendarMonthChangeReason,
    event: Event,
  ) {
    const model = this.model()
    if (!month || month === model.visibleMonth) {
      this.update({ activeWeek: start })
      const element = this.findRow(start)
      if (element) {
        element.focus()
      } else {
        this.pendingFocus = start
      }
      return
    }
    if (this.getParams().setVisibleMonth(month, reason, event)) {
      this.pendingFocus = start
      this.update({ activeWeek: start })
    }
  }

  highlightWeek(value: DateString | null | undefined) {
    if (!value || !isValidDate(value)) {
      return
    }
    const model = this.model()
    const start = getWeekStart(value, model.rule)
    if (model.activeWeek !== start) {
      this.update({ activeWeek: start })
    }
    if (model.focusedWeek != null && model.focusedWeek !== start) {
      this.moveTo(
        start,
        getWeekFocusMonth(model, model.focusedWeek, start, 'ArrowDown'),
        'none',
        new Event('base-ui'),
      )
    }
  }

  onKeyDown = (event: CalendarKeyboardEvent) => {
    const native = event.nativeEvent ?? (event as unknown as Event)
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const start = this.getRowStart(event.target)
      if (start) {
        event.preventDefault()
        this.pressRow(start, native, 'keyboard')
      }
      return
    }
    if (!isWeekNavigationKey(event.key)) {
      return
    }
    const from = this.getRowStart(event.target)
    if (!from) {
      return
    }
    event.preventDefault()
    const model = this.model()
    const target = getWeekFocusTarget(model, from, event.key, event.shiftKey)
    if (target) {
      this.moveTo(
        target,
        getWeekFocusMonth(model, from, target, event.key, event.shiftKey),
        'keyboard',
        native,
      )
    }
  }

  pressRow(start: DateString, event: Event, reason: WeekCalendarChangeReason) {
    const model = this.model()
    const press = getWeekPress(model, start)
    if (!press) {
      return
    }
    this.update({ activeWeek: start })
    const kept = this.getParams().commit(
      press.value,
      getWeekOfValue(press.value, model.rule),
      reason,
      event,
    )
    if (kept) {
      this.update({
        status: getWeekStatusMessage(
          model,
          press.value ? { type: 'select', start: press.value } : { type: 'clear' },
        ),
      })
    }
  }

  onRowFocus(start: DateString) {
    this.pendingFocus = null
    const changed = this.interaction.focusedWeek !== start
    this.update({ activeWeek: start, focusedWeek: start })
    if (changed) {
      this.getParams().onHighlightChange?.(start)
    }
  }

  onBlur() {
    if (this.interaction.focusedWeek != null) {
      this.update({ focusedWeek: null })
      this.getParams().onHighlightChange?.(null)
    }
  }

  get status() {
    return this.interaction.status
  }

  dispose() {
    this.root = null
    this.pendingFocus = null
    this.calendar.dispose()
  }
}

export function getWeekCalendarHiddenInput(options: {
  value: unknown
  rule: WeekCalendarModel['rule']
  name: string | undefined
  id: string | undefined
  required: boolean
  min: string | undefined
  max: string | undefined
}) {
  const hidden = getCalendarHiddenInputs({
    mode: 'single',
    value: snapWeekValue(options.value, options.rule),
    name: options.name,
    id: options.id,
    required: options.required,
    min: options.min,
    max: options.max,
  })
  return { input: hidden.input, fieldValue: hidden.fieldValue, filled: hidden.filled }
}

export function checkWeekCalendarRow(model: WeekCalendarModel, value: unknown) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (!isValidDate(value) || getWeekStart(value, model.rule) !== value) {
    warn(WEEK_CALENDAR_WARNINGS.rowValue(value))
  }
}

function checkWeekCalendarInput(params: WeekCalendarControllerParams, model: WeekCalendarModel) {
  if (params.value != null && !isValidDate(params.value)) {
    warn(WEEK_CALENDAR_WARNINGS.value(params.value))
  }
  if (params.minimalDays != null && !isValidMinimalDays(params.minimalDays)) {
    warn(WEEK_CALENDAR_WARNINGS.minimalDays(params.minimalDays, model.rule.minimalDays))
  }
  if (params.weekRule === 'iso') {
    if (params.firstDayOfWeek != null) {
      warn(WEEK_CALENDAR_WARNINGS.isoOverride('firstDayOfWeek', params.firstDayOfWeek))
    }
    if (params.minimalDays != null) {
      warn(WEEK_CALENDAR_WARNINGS.isoOverride('minimalDays', params.minimalDays))
    }
  }
}

export class WeekFormReset {
  private form: HTMLFormElement | null = null

  constructor(private readonly onReset: (event: Event) => void) {}

  sync(input: HTMLInputElement | null) {
    const form = input?.form ?? null
    if (form === this.form) {
      return
    }
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  private handleReset = (event: Event) => {
    this.onReset(event)
  }

  dispose() {
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = null
  }
}
