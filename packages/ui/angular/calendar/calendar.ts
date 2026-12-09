import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarGridRow,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonth as CalendarMonthPrimitive,
  CalendarMonthGrid as CalendarMonthGridPrimitive,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarRoot,
  CalendarViewTrigger as CalendarViewTriggerPrimitive,
  CalendarYear as CalendarYearPrimitive,
  CalendarYearGrid as CalendarYearGridPrimitive,
} from '@hamur/ui-angular/calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  calendarCaptionClassName,
  calendarCaptionHeadingClassName,
  calendarCellClassName,
  calendarClassName,
  calendarDayClassName,
  calendarGridClassName,
  calendarHeadingClassName,
  calendarMonthClassName,
  calendarMonthsClassName,
  calendarNavButtonClassName,
  calendarNavClassName,
  calendarNavIconClassName,
  calendarPeriodCellClassName,
  calendarPeriodClassName,
  calendarPeriodRowClassName,
  calendarViewTriggerClassName,
  calendarWeekClassName,
  calendarWeekdayClassName,
  calendarWeekdaysClassName,
} from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// shadcn's `Calendar` over hamur's Calendar. The element carries the Root, and its template
// draws the header and the grids unless it has content of its own, as React's `children` does.
// `CalendarContent` is that default content, shared with RangeCalendar and the pickers' calendars.

/**
 * `<div uiCalendarDayButton>`: the day inside a cell, drawn as `buttonVariants` ghost icon.
 * Place it in a `hamurCalendarCell`.
 */
@Directive({
  selector: '[uiCalendarDayButton]',
  hostDirectives: [{ directive: CalendarDay, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'calendar-day', '[class]': 'computedClass()' },
})
class CalendarDayButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost', size: 'icon' }), calendarDayClassName, this.userClass()),
  )
}

/** `<span uiCalendarMonth>`: the month inside a cell, drawn as `buttonVariants` ghost. */
@Directive({
  selector: '[uiCalendarMonth]',
  hostDirectives: [{ directive: CalendarMonthPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'calendar-month-label', '[class]': 'computedClass()' },
})
class CalendarMonth {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, this.userClass()),
  )
}

/** `<span uiCalendarYear>`: the year inside a cell, drawn as `buttonVariants` ghost. */
@Directive({
  selector: '[uiCalendarYear]',
  hostDirectives: [{ directive: CalendarYearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'calendar-year-label', '[class]': 'computedClass()' },
})
class CalendarYear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, this.userClass()),
  )
}

/**
 * `<table uiCalendarMonthGrid [offset]="0">`: every month of the year, styled, in rows of the
 * Root's `columns`, unless it has content of its own.
 */
@Component({
  selector: '[uiCalendarMonthGrid]',
  imports: [CalendarGridBody, CalendarGridRow, CalendarCell, CalendarMonth],
  hostDirectives: [
    { directive: CalendarMonthGridPrimitive, inputs: ['offset', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'calendar-month-grid', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <tbody hamurCalendarGridBody>
        @for (row of grid.rows(); track $index) {
          <tr hamurCalendarGridRow [class]="rowClassName">
            @for (entry of row; track entry.month) {
              <td
                hamurCalendarCell
                [month]="entry.month"
                data-slot="calendar-month-cell"
                [class]="cellClassName"
              >
                <span uiCalendarMonth></span>
              </td>
            }
          </tr>
        }
      </tbody>
    </ng-content>
  `,
})
class CalendarMonthGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly rowClassName = calendarPeriodRowClassName
  protected readonly cellClassName = calendarPeriodCellClassName
  protected readonly grid = inject(CalendarMonthGridPrimitive)
  protected readonly computedClass = computed(() => cn(calendarGridClassName, this.userClass()))
}

/**
 * `<table uiCalendarYearGrid [offset]="0">`: the page of years, styled, in rows of the Root's
 * `columns`, unless it has content of its own.
 */
@Component({
  selector: '[uiCalendarYearGrid]',
  imports: [CalendarGridBody, CalendarGridRow, CalendarCell, CalendarYear],
  hostDirectives: [
    { directive: CalendarYearGridPrimitive, inputs: ['offset', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'calendar-year-grid', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <tbody hamurCalendarGridBody>
        @for (row of grid.rows(); track $index) {
          <tr hamurCalendarGridRow [class]="rowClassName">
            @for (entry of row; track entry.year) {
              <td
                hamurCalendarCell
                [year]="entry.year"
                data-slot="calendar-year-cell"
                [class]="cellClassName"
              >
                <span uiCalendarYear></span>
              </td>
            }
          </tr>
        }
      </tbody>
    </ng-content>
  `,
})
class CalendarYearGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly rowClassName = calendarPeriodRowClassName
  protected readonly cellClassName = calendarPeriodCellClassName
  protected readonly grid = inject(CalendarYearGridPrimitive)
  protected readonly computedClass = computed(() => cn(calendarGridClassName, this.userClass()))
}

/**
 * `<button uiCalendarViewTrigger>`: a ghost icon button with lucide's ChevronDown, turned over while
 * a month or year grid shows, unless it has content.
 */
@Component({
  selector: '[uiCalendarViewTrigger]',
  hostDirectives: [{ directive: CalendarViewTriggerPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'calendar-view-trigger', '[class]': 'computedClass()' },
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
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </ng-content>
  `,
})
class CalendarViewTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      calendarViewTriggerClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<div uiCalendarContent [months]="2">`: the previous and next buttons and one heading and grid
 * per month. `months` is the `visibleMonths` of the Root.
 */
@Component({
  selector: '[uiCalendarContent]',
  imports: [
    CalendarPrevButton,
    CalendarNextButton,
    CalendarHeading,
    CalendarGrid,
    CalendarGridHeader,
    CalendarHeaderCell,
    CalendarGridBody,
    CalendarGridRow,
    CalendarCell,
    CalendarDayButton,
    CalendarViewTrigger,
    CalendarMonthGrid,
    CalendarYearGrid,
  ],
  host: { 'data-slot': 'calendar-months', '[class]': 'monthsClassName' },
  template: `
    <div data-slot="calendar-nav" [class]="navClassName">
      <button hamurCalendarPrevButton data-slot="calendar-prev-button" [class]="navButtonClass()">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          [class]="navIconClassName"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <button hamurCalendarNextButton data-slot="calendar-next-button" [class]="navButtonClass()">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          [class]="navIconClassName"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </div>
    @for (offset of offsets(); track offset) {
      <div data-slot="calendar-month" [class]="monthClassName">
        @if (views()) {
          <div data-slot="calendar-caption" [class]="captionClassName">
            <h2
              hamurCalendarHeading
              [offset]="offset"
              data-slot="calendar-heading"
              [class]="captionHeadingClassName"
            ></h2>
            @if (offset === 0) {
              <button uiCalendarViewTrigger></button>
            }
          </div>
        } @else {
          <h2
            hamurCalendarHeading
            [offset]="offset"
            data-slot="calendar-heading"
            [class]="headingClassName"
          ></h2>
        }
        <table
          hamurCalendarGrid
          #grid="hamurCalendarGrid"
          [offset]="offset"
          data-slot="calendar-grid"
          [class]="gridClassName"
        >
          <thead hamurCalendarGridHeader>
            <tr hamurCalendarGridRow [class]="weekdaysClassName">
              @for (weekday of grid.weekdays(); track weekday.index) {
                <th
                  hamurCalendarHeaderCell
                  [weekday]="weekday.index"
                  data-slot="calendar-weekday"
                  [class]="weekdayClassName"
                ></th>
              }
            </tr>
          </thead>
          <tbody hamurCalendarGridBody>
            @for (week of grid.weeks(); track $index) {
              <tr hamurCalendarGridRow [class]="weekClassName">
                @for (day of week; track day.date) {
                  <td
                    hamurCalendarCell
                    [date]="day.date"
                    data-slot="calendar-cell"
                    [class]="cellClass(day.outsideMonth)"
                  >
                    @if (showOutsideDays() || !day.outsideMonth) {
                      <span uiCalendarDayButton></span>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
        @if (views()) {
          <table uiCalendarMonthGrid [offset]="offset"></table>
          <table uiCalendarYearGrid [offset]="offset"></table>
        }
      </div>
    }
  `,
})
class CalendarContent {
  /** How many months to draw: the `visibleMonths` of the Root. */
  readonly months = input<number | undefined>(1)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly showOutsideDays = input(true)
  /** Whether to draw the ViewTrigger and the month and year grids. */
  readonly views = input(false)

  protected readonly monthsClassName = calendarMonthsClassName
  protected readonly navClassName = calendarNavClassName
  protected readonly navIconClassName = calendarNavIconClassName
  protected readonly monthClassName = calendarMonthClassName
  protected readonly headingClassName = calendarHeadingClassName
  protected readonly captionClassName = calendarCaptionClassName
  protected readonly captionHeadingClassName = calendarCaptionHeadingClassName
  protected readonly gridClassName = calendarGridClassName
  protected readonly weekdaysClassName = calendarWeekdaysClassName
  protected readonly weekdayClassName = calendarWeekdayClassName
  protected readonly weekClassName = calendarWeekClassName

  protected readonly offsets = computed(() =>
    Array.from({ length: this.months() ?? 1 }, (_, offset) => offset),
  )
  protected readonly navButtonClass = computed(() =>
    cn(buttonVariants({ variant: this.buttonVariant() }), calendarNavButtonClassName),
  )

  protected cellClass(outsideMonth: boolean) {
    return cn(calendarCellClassName, !this.showOutsideDays() && outsideMonth && 'invisible')
  }
}

/**
 * `<div uiCalendar aria-label="Delivery date">`: the Root, with `multiple`, and shadcn's classes.
 * Content inside it replaces the header and the grids.
 */
@Component({
  selector: '[uiCalendar]',
  imports: [CalendarContent],
  hostDirectives: [
    {
      directive: CalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'multiple',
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
        'maxSelected',
        'labels',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'visibleMonthChange', 'viewChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'calendar', '[class]': 'computedClass()' },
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
class Calendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly showOutsideDays = input(true)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly root = inject(CalendarRoot)
  protected readonly computedClass = computed(() => cn(calendarClassName, this.userClass()))
}

export {
  Calendar,
  CalendarContent,
  CalendarDayButton,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
}
