import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef, Signal } from '@angular/core'
import { CalendarGrid, CalendarMonthGrid, CalendarYearGrid } from './parts'
import type {
  CalendarGridContentContext,
  CalendarMonthGridContentContext,
  CalendarYearGridContentContext,
} from './types'

/**
 * Renders the template of a grid with the grid's data, and removes it while the grid is not shown
 * (a month or year grid of another view), as upstream renders no children then.
 */
function useGridTemplate<Data, Context extends object>(
  grid: Signal<Data | null>,
  toContext: (data: Data) => Context,
) {
  const template = inject<TemplateRef<Context>>(TemplateRef)
  const container = inject(ViewContainerRef)
  let view: EmbeddedViewRef<Context> | undefined
  effect(() => {
    const data = grid()
    untracked(() => {
      if (!data) {
        view?.destroy()
        view = undefined
        return
      }
      const context = toContext(data)
      if (!view) {
        view = container.createEmbeddedView(template, context)
      } else {
        Object.assign(view.context, context)
      }
      view.detectChanges()
    })
  })
}

/**
 * The content of a grid as a template: `<ng-template hamurCalendarGridContent let-grid>`, with
 * `grid` (also `let-weeks="weeks"`, `let-weekdays="weekdays"`, `let-month="month"`,
 * `let-label="label"`) following the visible month.
 */
@Directive({
  selector: 'ng-template[hamurCalendarGridContent], ng-template[hamurRangeCalendarGridContent]',
  exportAs: 'hamurCalendarGridContent',
})
export class CalendarGridContent {
  static ngTemplateContextGuard(
    _directive: CalendarGridContent,
    _context: unknown,
  ): _context is CalendarGridContentContext {
    return true
  }

  constructor() {
    const grid = inject(CalendarGrid, { optional: true })
    if (!grid) {
      throw new Error(
        'Base UI: CalendarGrid is missing. hamurCalendarGridContent must be placed within hamurCalendarGrid.',
      )
    }
    useGridTemplate(grid.grid, (data) => ({
      $implicit: data,
      month: data.month,
      label: data.label,
      weeks: data.weeks,
      weekdays: data.weekdays,
    }))
  }
}

/**
 * The content of a month grid as a template: `<ng-template hamurCalendarMonthGridContent let-grid>`,
 * with `grid` (also `let-rows="rows"`, `let-year="year"`, `let-label="label"`) following the
 * visible year.
 */
@Directive({
  selector:
    'ng-template[hamurCalendarMonthGridContent], ng-template[hamurRangeCalendarMonthGridContent], ng-template[hamurMonthCalendarMonthGridContent], ng-template[hamurMonthRangeCalendarMonthGridContent]',
  exportAs: 'hamurCalendarMonthGridContent',
})
export class CalendarMonthGridContent {
  static ngTemplateContextGuard(
    _directive: CalendarMonthGridContent,
    _context: unknown,
  ): _context is CalendarMonthGridContentContext {
    return true
  }

  constructor() {
    const grid = inject(CalendarMonthGrid, { optional: true })
    if (!grid) {
      throw new Error(
        'Base UI: CalendarMonthGrid is missing. hamurCalendarMonthGridContent must be placed within hamurCalendarMonthGrid.',
      )
    }
    useGridTemplate(grid.grid, (data) => ({
      $implicit: data,
      year: data.year,
      label: data.label,
      rows: data.rows,
    }))
  }
}

/**
 * The content of a year grid as a template: `<ng-template hamurCalendarYearGridContent let-grid>`,
 * with `grid` (also `let-rows="rows"`, `let-first="first"`, `let-last="last"`, `let-label="label"`)
 * following the visible page.
 */
@Directive({
  selector:
    'ng-template[hamurCalendarYearGridContent], ng-template[hamurRangeCalendarYearGridContent], ng-template[hamurMonthCalendarYearGridContent], ng-template[hamurMonthRangeCalendarYearGridContent], ng-template[hamurYearCalendarYearGridContent], ng-template[hamurYearRangeCalendarYearGridContent]',
  exportAs: 'hamurCalendarYearGridContent',
})
export class CalendarYearGridContent {
  static ngTemplateContextGuard(
    _directive: CalendarYearGridContent,
    _context: unknown,
  ): _context is CalendarYearGridContentContext {
    return true
  }

  constructor() {
    const grid = inject(CalendarYearGrid, { optional: true })
    if (!grid) {
      throw new Error(
        'Base UI: CalendarYearGrid is missing. hamurCalendarYearGridContent must be placed within hamurCalendarYearGrid.',
      )
    }
    useGridTemplate(grid.grid, (data) => ({
      $implicit: data,
      first: data.first,
      last: data.last,
      label: data.label,
      rows: data.rows,
    }))
  }
}
