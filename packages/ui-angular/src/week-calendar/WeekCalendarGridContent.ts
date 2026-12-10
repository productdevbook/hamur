import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import type {
  CalendarWeekday,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarGridWeek,
} from '@hamur/ui-core'
import { WeekCalendarGrid } from './parts'

/** The context of `<ng-template hamurWeekCalendarGridContent let-grid>`. */
export interface WeekCalendarGridContentContext {
  $implicit: WeekCalendarGridData
  month: string
  label: string
  weeks: WeekCalendarGridWeek[]
  weekdays: CalendarWeekday[]
}

/**
 * The content of a grid as a template: `<ng-template hamurWeekCalendarGridContent let-grid>`, with
 * `grid` (also `let-weeks="weeks"`, `let-weekdays="weekdays"`, `let-month="month"`,
 * `let-label="label"`) following the visible month.
 */
@Directive({
  selector: 'ng-template[hamurWeekCalendarGridContent]',
  exportAs: 'hamurWeekCalendarGridContent',
})
export class WeekCalendarGridContent {
  static ngTemplateContextGuard(
    _directive: WeekCalendarGridContent,
    _context: unknown,
  ): _context is WeekCalendarGridContentContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<WeekCalendarGridContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const grid = inject(WeekCalendarGrid, { optional: true })
    if (!grid) {
      throw new Error(
        'Base UI: WeekCalendarGrid is missing. hamurWeekCalendarGridContent must be placed within hamurWeekCalendarGrid.',
      )
    }
    let view: EmbeddedViewRef<WeekCalendarGridContentContext> | undefined
    effect(() => {
      const data = grid.grid()
      const context: WeekCalendarGridContentContext = {
        $implicit: data,
        month: data.month,
        label: data.label,
        weeks: data.weeks,
        weekdays: data.weekdays,
      }
      untracked(() => {
        if (!view) {
          view = container.createEmbeddedView(template, context)
        } else {
          Object.assign(view.context, context)
        }
        view.detectChanges()
      })
    })
  }
}
