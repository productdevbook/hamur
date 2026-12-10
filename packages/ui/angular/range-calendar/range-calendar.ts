import { Component, computed, inject, input } from '@angular/core'
import { RangeCalendarRoot } from '@hamur/ui-angular/range-calendar'
import type { VariantProps } from 'class-variance-authority'
import { calendarClassName } from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { CalendarContent } from '../calendar/calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: the Calendar's markup on the range Root, Base UI's ID as slug (BN-331, question 10).

/**
 * `<div uiRangeCalendar aria-label="Stay">`: the range Root with the Calendar's classes. Content
 * inside it replaces the header and the grids.
 */
@Component({
  selector: '[uiRangeCalendar]',
  imports: [CalendarContent],
  hostDirectives: [
    {
      directive: RangeCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'min',
        'max',
        'isDateUnavailable',
        'isDateDisabled',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'locale',
        'firstDayOfWeek',
        'visibleMonth',
        'defaultVisibleMonth',
        'visibleMonths',
        'pageBehavior',
        'fixedWeeks',
        'today',
        'timeZone',
        'highlightedDate',
        'view',
        'defaultView',
        'views',
        'columns',
        'yearsPerPage',
        'disallowEmptySelection',
        'labels',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'visibleMonthChange', 'viewChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'range-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div
        uiCalendarContent
        [months]="root.visibleMonths()"
        [buttonVariant]="buttonVariant()"
        [showOutsideDays]="showOutsideDays()"
        [views]="root.views() !== undefined"
      ></div>
    </ng-content>
  `,
})
class RangeCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly showOutsideDays = input(true)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly root = inject(RangeCalendarRoot)
  protected readonly computedClass = computed(() => cn(calendarClassName, this.userClass()))
}

export { RangeCalendar }
