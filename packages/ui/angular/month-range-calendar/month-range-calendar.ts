import { Component, computed, inject, input } from '@angular/core'
import { MonthRangeCalendarRoot } from '@hamur/ui-angular/month-range-calendar'
import type { VariantProps } from 'class-variance-authority'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { MonthCalendarContent } from '../month-calendar/month-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: the Month Calendar's markup on the range Root, Base UI's ID as slug.

/**
 * `<div uiMonthRangeCalendar aria-label="Reporting period">`: the range Root with the Month Calendar's
 * classes. Content inside it replaces the header and the grids.
 */
@Component({
  selector: '[uiMonthRangeCalendar]',
  imports: [MonthCalendarContent],
  hostDirectives: [
    {
      directive: MonthRangeCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'disallowEmptySelection',
        'min',
        'max',
        'isMonthUnavailable',
        'isMonthDisabled',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'locale',
        'visibleYear',
        'defaultVisibleYear',
        'visibleYears',
        'pageBehavior',
        'view',
        'defaultView',
        'views',
        'columns',
        'yearsPerPage',
        'today',
        'timeZone',
        'highlightedMonth',
        'labels',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'visibleYearChange', 'viewChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'month-range-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div
        uiMonthCalendarContent
        [years]="root.visibleYears()"
        [buttonVariant]="buttonVariant()"
      ></div>
    </ng-content>
  `,
})
class MonthRangeCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly root = inject(MonthRangeCalendarRoot)
  protected readonly computedClass = computed(() => cn(monthCalendarClassName, this.userClass()))
}

export { MonthRangeCalendar }
