import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  WeekCalendarCell as WeekCalendarCellPrimitive,
  WeekCalendarDay as WeekCalendarDayPrimitive,
  WeekCalendarGrid as WeekCalendarGridPrimitive,
  WeekCalendarGridBody as WeekCalendarGridBodyPrimitive,
  WeekCalendarGridHeader as WeekCalendarGridHeaderPrimitive,
  WeekCalendarGridRow as WeekCalendarGridRowPrimitive,
  WeekCalendarHeaderCell as WeekCalendarHeaderCellPrimitive,
  WeekCalendarHeading as WeekCalendarHeadingPrimitive,
  WeekCalendarNextButton as WeekCalendarNextButtonPrimitive,
  WeekCalendarPrevButton as WeekCalendarPrevButtonPrimitive,
  WeekCalendarRoot,
  WeekCalendarRow as WeekCalendarRowPrimitive,
  WeekCalendarWeekNumber as WeekCalendarWeekNumberPrimitive,
  WeekCalendarWeekNumberHeaderCell as WeekCalendarWeekNumberHeaderCellPrimitive,
} from '@hamur/ui-angular/week-calendar'
import { cn } from '../../styles/utils.ts'
import {
  weekCalendarCellClassName,
  weekCalendarClassName,
  weekCalendarDayClassName,
  weekCalendarGridClassName,
  weekCalendarHeadingClassName,
  weekCalendarMonthClassName,
  weekCalendarMonthsClassName,
  weekCalendarNavButtonClassName,
  weekCalendarNavClassName,
  weekCalendarNavIconClassName,
  weekCalendarRowClassName,
  weekCalendarWeekNumberClassName,
  weekCalendarWeekNumberHeaderCellClassName,
  weekCalendarWeekdayClassName,
  weekCalendarWeekdaysClassName,
} from '../../styles/week-calendar.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

@Component({
  selector: '[uiWeekCalendarPrevButton]',
  hostDirectives: [
    { directive: WeekCalendarPrevButtonPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-prev-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [class]="iconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </ng-content>
  `,
})
class WeekCalendarPrevButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = weekCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiWeekCalendarNextButton]',
  hostDirectives: [
    { directive: WeekCalendarNextButtonPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-next-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [class]="iconClassName"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </ng-content>
  `,
})
class WeekCalendarNextButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = weekCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), weekCalendarNavButtonClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekCalendarHeading]',
  hostDirectives: [
    { directive: WeekCalendarHeadingPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-heading', '[class]': 'computedClass()' },
})
class WeekCalendarHeading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(weekCalendarHeadingClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekCalendarGrid]',
  exportAs: 'uiWeekCalendarGrid',
  hostDirectives: [
    { directive: WeekCalendarGridPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-grid', '[class]': 'computedClass()' },
})
class WeekCalendarGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly base = inject(WeekCalendarGridPrimitive)
  readonly grid = this.base.grid
  readonly month = this.base.month
  readonly label = this.base.label
  readonly weeks = this.base.weeks
  readonly weekdays = this.base.weekdays

  protected readonly computedClass = computed(() => cn(weekCalendarGridClassName, this.userClass()))
}

@Directive({
  selector: '[uiWeekCalendarGridHeader]',
  hostDirectives: [
    { directive: WeekCalendarGridHeaderPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-grid-header' },
})
class WeekCalendarGridHeader {}

@Directive({
  selector: '[uiWeekCalendarGridBody]',
  hostDirectives: [{ directive: WeekCalendarGridBodyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'week-calendar-grid-body' },
})
class WeekCalendarGridBody {}

@Directive({
  selector: '[uiWeekCalendarGridRow]',
  hostDirectives: [{ directive: WeekCalendarGridRowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'week-calendar-grid-row' },
})
class WeekCalendarGridRow {}

@Component({
  selector: '[uiWeekCalendarWeekNumberHeaderCell]',
  hostDirectives: [
    { directive: WeekCalendarWeekNumberHeaderCellPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-week-number-header-cell', '[class]': 'computedClass()' },
  template: `<ng-content>Wk</ng-content>`,
})
class WeekCalendarWeekNumberHeaderCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(weekCalendarWeekNumberHeaderCellClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekCalendarHeaderCell]',
  hostDirectives: [
    { directive: WeekCalendarHeaderCellPrimitive, inputs: ['weekday', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-weekday', '[class]': 'computedClass()' },
})
class WeekCalendarHeaderCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(weekCalendarWeekdayClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekCalendarRow]',
  hostDirectives: [
    { directive: WeekCalendarRowPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-row', '[class]': 'computedClass()' },
})
class WeekCalendarRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekCalendarRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiWeekCalendarWeekNumber]',
  hostDirectives: [
    { directive: WeekCalendarWeekNumberPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-week-number', '[class]': 'computedClass()' },
})
class WeekCalendarWeekNumber {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(weekCalendarWeekNumberClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekCalendarCell]',
  hostDirectives: [
    { directive: WeekCalendarCellPrimitive, inputs: ['date', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'week-calendar-cell', '[class]': 'computedClass()' },
})
class WeekCalendarCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekCalendarCellClassName, this.userClass()))
}

@Directive({
  selector: '[uiWeekCalendarDay]',
  hostDirectives: [{ directive: WeekCalendarDayPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'week-calendar-day', '[class]': 'computedClass()' },
})
class WeekCalendarDay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekCalendarDayClassName, this.userClass()))
}

@Component({
  selector: '[uiWeekCalendarContent]',
  imports: [
    WeekCalendarPrevButton,
    WeekCalendarNextButton,
    WeekCalendarHeading,
    WeekCalendarGrid,
    WeekCalendarGridHeader,
    WeekCalendarGridBody,
    WeekCalendarGridRow,
    WeekCalendarWeekNumberHeaderCell,
    WeekCalendarHeaderCell,
    WeekCalendarRow,
    WeekCalendarWeekNumber,
    WeekCalendarCell,
    WeekCalendarDay,
  ],
  host: { 'data-slot': 'week-calendar-months', '[class]': 'monthsClassName' },
  template: `
    <div data-slot="week-calendar-nav" [class]="navClassName">
      <button uiWeekCalendarPrevButton></button>
      <button uiWeekCalendarNextButton></button>
    </div>
    <div data-slot="week-calendar-month" [class]="monthClassName">
      <h2 uiWeekCalendarHeading></h2>
      <table uiWeekCalendarGrid #grid="uiWeekCalendarGrid">
        <thead uiWeekCalendarGridHeader>
          <tr uiWeekCalendarGridRow [class]="weekdaysClassName">
            <th uiWeekCalendarWeekNumberHeaderCell></th>
            @for (weekday of grid.weekdays(); track weekday.index) {
              <th uiWeekCalendarHeaderCell [weekday]="weekday.index"></th>
            }
          </tr>
        </thead>
        <tbody uiWeekCalendarGridBody>
          @for (row of grid.weeks(); track row.week.start) {
            <tr uiWeekCalendarRow [value]="row.week.start">
              <th uiWeekCalendarWeekNumber></th>
              @for (day of row.days; track day.date) {
                <td uiWeekCalendarCell [date]="day.date">
                  <span uiWeekCalendarDay></span>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
class WeekCalendarContent {
  protected readonly monthsClassName = weekCalendarMonthsClassName
  protected readonly navClassName = weekCalendarNavClassName
  protected readonly monthClassName = weekCalendarMonthClassName
  protected readonly weekdaysClassName = weekCalendarWeekdaysClassName
}

@Component({
  selector: '[uiWeekCalendar]',
  imports: [WeekCalendarContent],
  hostDirectives: [
    {
      directive: WeekCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'min',
        'max',
        'isWeekDisabled',
        'isWeekUnavailable',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'locale',
        'weekRule',
        'firstDayOfWeek',
        'minimalDays',
        'visibleMonth',
        'defaultVisibleMonth',
        'fixedWeeks',
        'today',
        'timeZone',
        'highlightedWeek',
        'disallowEmptySelection',
        'labels',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'visibleMonthChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'week-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiWeekCalendarContent></div>
    </ng-content>
  `,
})
class WeekCalendar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekCalendarClassName, this.userClass()))
}

export {
  WeekCalendar,
  WeekCalendarCell,
  WeekCalendarContent,
  WeekCalendarDay,
  WeekCalendarGrid,
  WeekCalendarGridBody,
  WeekCalendarGridHeader,
  WeekCalendarGridRow,
  WeekCalendarHeaderCell,
  WeekCalendarHeading,
  WeekCalendarNextButton,
  WeekCalendarPrevButton,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarWeekNumberHeaderCell,
}
