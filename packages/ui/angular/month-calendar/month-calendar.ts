import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
  MonthCalendarRoot,
} from '@hamur/ui-angular/month-calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  monthCalendarCaptionClassName,
  monthCalendarCellClassName,
  monthCalendarClassName,
  monthCalendarGridClassName,
  monthCalendarHeadingClassName,
  monthCalendarNavButtonClassName,
  monthCalendarNavClassName,
  monthCalendarNavIconClassName,
  monthCalendarPageClassName,
  monthCalendarPagesClassName,
  monthCalendarPeriodClassName,
  monthCalendarRowClassName,
  monthCalendarViewTriggerClassName,
} from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/month-calendar` with every input and output passed through. The element
// with `uiMonthCalendar` carries the Root, and its template draws the header and the grids unless
// it has content of its own. `MonthCalendarContent` is that default content, shared with
// MonthRangeCalendar and the month pickers' calendars.

/** `<span uiMonthCalendarMonth>`: the month inside a cell, drawn as `buttonVariants` ghost. */
@Directive({
  selector: '[uiMonthCalendarMonth]',
  hostDirectives: [{ directive: CalendarMonth, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-month', '[class]': 'computedClass()' },
})
class MonthCalendarMonth {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, this.userClass()),
  )
}

/** `<span uiMonthCalendarYear>`: the year inside a cell, drawn as `buttonVariants` ghost. */
@Directive({
  selector: '[uiMonthCalendarYear]',
  hostDirectives: [{ directive: CalendarYear, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-year', '[class]': 'computedClass()' },
})
class MonthCalendarYear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, this.userClass()),
  )
}

/** `<td uiMonthCalendarCell [month]="month">`: the focus holder, with the range band and the ring. */
@Directive({
  selector: '[uiMonthCalendarCell]',
  hostDirectives: [
    { directive: CalendarCell, inputs: ['date', 'month', 'year', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-calendar-cell', '[class]': 'computedClass()' },
})
class MonthCalendarCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthCalendarCellClassName, this.userClass()),
  )
}

/** `<tr uiMonthCalendarGridRow>`: one row of months or years. */
@Directive({
  selector: '[uiMonthCalendarGridRow]',
  hostDirectives: [{ directive: CalendarGridRow, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-grid-row', '[class]': 'computedClass()' },
})
class MonthCalendarGridRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(monthCalendarRowClassName, this.userClass()))
}

/** `<tbody uiMonthCalendarGridBody>`. */
@Directive({
  selector: '[uiMonthCalendarGridBody]',
  hostDirectives: [{ directive: CalendarGridBody, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-grid-body' },
})
class MonthCalendarGridBody {}

/**
 * `<table uiMonthCalendarMonthGrid [offset]="0">`: the twelve months, styled, in rows of the Root's
 * `columns`, unless it has content of its own.
 */
@Component({
  selector: '[uiMonthCalendarMonthGrid]',
  imports: [MonthCalendarGridBody, MonthCalendarGridRow, MonthCalendarCell, MonthCalendarMonth],
  hostDirectives: [{ directive: CalendarMonthGrid, inputs: ['offset', 'className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-month-grid', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <tbody uiMonthCalendarGridBody>
        @for (row of grid.rows(); track $index) {
          <tr uiMonthCalendarGridRow>
            @for (entry of row; track entry.month) {
              <td uiMonthCalendarCell [month]="entry.month">
                <span uiMonthCalendarMonth></span>
              </td>
            }
          </tr>
        }
      </tbody>
    </ng-content>
  `,
})
class MonthCalendarMonthGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly grid = inject(CalendarMonthGrid)
  protected readonly computedClass = computed(() =>
    cn(monthCalendarGridClassName, this.userClass()),
  )
}

/**
 * `<table uiMonthCalendarYearGrid [offset]="0">`: the page of years, styled, in rows of the Root's
 * `columns`, unless it has content of its own.
 */
@Component({
  selector: '[uiMonthCalendarYearGrid]',
  imports: [MonthCalendarGridBody, MonthCalendarGridRow, MonthCalendarCell, MonthCalendarYear],
  hostDirectives: [{ directive: CalendarYearGrid, inputs: ['offset', 'className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-year-grid', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <tbody uiMonthCalendarGridBody>
        @for (row of grid.rows(); track $index) {
          <tr uiMonthCalendarGridRow>
            @for (entry of row; track entry.year) {
              <td uiMonthCalendarCell [year]="entry.year">
                <span uiMonthCalendarYear></span>
              </td>
            }
          </tr>
        }
      </tbody>
    </ng-content>
  `,
})
class MonthCalendarYearGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly grid = inject(CalendarYearGrid)
  protected readonly computedClass = computed(() =>
    cn(monthCalendarGridClassName, this.userClass()),
  )
}

/** `<h2 uiMonthCalendarHeading [offset]="0">`: the year, or the page of years. */
@Directive({
  selector: '[uiMonthCalendarHeading]',
  hostDirectives: [{ directive: CalendarHeading, inputs: ['offset', 'className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-heading', '[class]': 'computedClass()' },
})
class MonthCalendarHeading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthCalendarHeadingClassName, this.userClass()),
  )
}

/**
 * `<button uiMonthCalendarViewTrigger>`: a ghost icon button with lucide's ChevronDown, turned over
 * while the year grid shows, unless it has content.
 */
@Component({
  selector: '[uiMonthCalendarViewTrigger]',
  hostDirectives: [{ directive: CalendarViewTrigger, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-view-trigger', '[class]': 'computedClass()' },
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
class MonthCalendarViewTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      monthCalendarViewTriggerClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthCalendarPrevButton>`: a ghost button with lucide's ChevronLeft unless it has content. */
@Component({
  selector: '[uiMonthCalendarPrevButton]',
  hostDirectives: [{ directive: CalendarPrevButton, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-prev-button', '[class]': 'computedClass()' },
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
class MonthCalendarPrevButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = monthCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant() }),
      monthCalendarNavButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthCalendarNextButton>`: a ghost button with lucide's ChevronRight unless it has content. */
@Component({
  selector: '[uiMonthCalendarNextButton]',
  hostDirectives: [{ directive: CalendarNextButton, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-calendar-next-button', '[class]': 'computedClass()' },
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
class MonthCalendarNextButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = monthCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant() }),
      monthCalendarNavButtonClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<div uiMonthCalendarContent [years]="2">`: the previous and next buttons, and per year a
 * caption (the heading, and the ViewTrigger beside the first) over its month and year grids.
 * `years` is the `visibleYears` of the Root.
 */
@Component({
  selector: '[uiMonthCalendarContent]',
  imports: [
    MonthCalendarPrevButton,
    MonthCalendarNextButton,
    MonthCalendarHeading,
    MonthCalendarViewTrigger,
    MonthCalendarMonthGrid,
    MonthCalendarYearGrid,
  ],
  host: { 'data-slot': 'month-calendar-pages', '[class]': 'pagesClassName' },
  template: `
    <div data-slot="month-calendar-nav" [class]="navClassName">
      <button uiMonthCalendarPrevButton [variant]="buttonVariant()"></button>
      <button uiMonthCalendarNextButton [variant]="buttonVariant()"></button>
    </div>
    @for (offset of offsets(); track offset) {
      <div data-slot="month-calendar-page" [class]="pageClassName">
        <div data-slot="month-calendar-caption" [class]="captionClassName">
          <h2 uiMonthCalendarHeading [offset]="offset"></h2>
          @if (offset === 0) {
            <button uiMonthCalendarViewTrigger></button>
          }
        </div>
        <table uiMonthCalendarMonthGrid [offset]="offset"></table>
        <table uiMonthCalendarYearGrid [offset]="offset"></table>
      </div>
    }
  `,
})
class MonthCalendarContent {
  /** How many years to draw: the `visibleYears` of the Root. */
  readonly years = input<number | undefined>(1)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')

  protected readonly pagesClassName = monthCalendarPagesClassName
  protected readonly navClassName = monthCalendarNavClassName
  protected readonly pageClassName = monthCalendarPageClassName
  protected readonly captionClassName = monthCalendarCaptionClassName

  protected readonly offsets = computed(() =>
    Array.from({ length: this.years() ?? 1 }, (_, offset) => offset),
  )
}

/**
 * `<div uiMonthCalendar aria-label="Billing month">`: the Root with the month calendar's classes.
 * Content inside it replaces the header and the grids.
 */
@Component({
  selector: '[uiMonthCalendar]',
  imports: [MonthCalendarContent],
  hostDirectives: [
    {
      directive: MonthCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'multiple',
        'maxSelected',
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
  host: { 'data-slot': 'month-calendar', '[class]': 'computedClass()' },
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
class MonthCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly root = inject(MonthCalendarRoot)
  protected readonly computedClass = computed(() => cn(monthCalendarClassName, this.userClass()))
}

export {
  MonthCalendar,
  MonthCalendarCell,
  MonthCalendarContent,
  MonthCalendarGridBody,
  MonthCalendarGridRow,
  MonthCalendarHeading,
  MonthCalendarMonth,
  MonthCalendarMonthGrid,
  MonthCalendarNextButton,
  MonthCalendarPrevButton,
  MonthCalendarViewTrigger,
  MonthCalendarYear,
  MonthCalendarYearGrid,
}
