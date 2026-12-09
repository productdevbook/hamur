import { Component, computed, input } from '@angular/core'
import { YearRangeCalendarRoot } from '@hamur/ui-angular/year-range-calendar'
import type { VariantProps } from 'class-variance-authority'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { YearCalendarContent } from '../year-calendar/year-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: the Year Calendar's markup on the range Root, Base UI's ID as slug.

/**
 * `<div uiYearRangeCalendar aria-label="Reporting period">`: the range Root with the Year Calendar's
 * classes. Content inside it replaces the header and the grid.
 */
@Component({
  selector: '[uiYearRangeCalendar]',
  imports: [YearCalendarContent],
  hostDirectives: [
    {
      directive: YearRangeCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'disallowEmptySelection',
        'min',
        'max',
        'isYearUnavailable',
        'isYearDisabled',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'locale',
        'visibleYear',
        'defaultVisibleYear',
        'columns',
        'yearsPerPage',
        'today',
        'timeZone',
        'highlightedYear',
        'labels',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'visibleYearChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'year-range-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiYearCalendarContent [buttonVariant]="buttonVariant()"></div>
    </ng-content>
  `,
})
class YearRangeCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarClassName, this.userClass()))
}

export { YearRangeCalendar }
