import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  CalendarCell,
  CalendarGridBody,
  CalendarGridRow,
  CalendarHeading,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarYear,
  CalendarYearGrid,
  YearCalendarRoot,
} from '@hamur/ui-angular/year-calendar'
import type { VariantProps } from 'class-variance-authority'
import {
  yearCalendarCellClassName,
  yearCalendarClassName,
  yearCalendarGridClassName,
  yearCalendarHeadingClassName,
  yearCalendarNavButtonClassName,
  yearCalendarNavClassName,
  yearCalendarNavIconClassName,
  yearCalendarPageClassName,
  yearCalendarRowClassName,
  yearCalendarYearClassName,
} from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/year-calendar` with every input and output passed through. The element
// with `uiYearCalendar` carries the Root, and its template draws the header and the grid unless
// it has content of its own. `YearCalendarContent` is that default content, shared with
// YearRangeCalendar and the year pickers' calendars.

/** `<span uiYearCalendarYear>`: the year inside a cell, drawn as `buttonVariants` ghost. */
@Directive({
  selector: '[uiYearCalendarYear]',
  hostDirectives: [{ directive: CalendarYear, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-year', '[class]': 'computedClass()' },
})
class YearCalendarYear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'ghost' }), yearCalendarYearClassName, this.userClass()),
  )
}

/** `<td uiYearCalendarCell [year]="year">`: the focus holder, with the range band and the ring. */
@Directive({
  selector: '[uiYearCalendarCell]',
  hostDirectives: [
    { directive: CalendarCell, inputs: ['date', 'month', 'year', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-calendar-cell', '[class]': 'computedClass()' },
})
class YearCalendarCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarCellClassName, this.userClass()))
}

/** `<tr uiYearCalendarGridRow>`: one row of years. */
@Directive({
  selector: '[uiYearCalendarGridRow]',
  hostDirectives: [{ directive: CalendarGridRow, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-grid-row', '[class]': 'computedClass()' },
})
class YearCalendarGridRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarRowClassName, this.userClass()))
}

/** `<tbody uiYearCalendarGridBody>`. */
@Directive({
  selector: '[uiYearCalendarGridBody]',
  hostDirectives: [{ directive: CalendarGridBody, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-grid-body' },
})
class YearCalendarGridBody {}

/**
 * `<table uiYearCalendarYearGrid [offset]="0">`: the page of years, styled, in rows of the Root's
 * `columns`, unless it has content of its own.
 */
@Component({
  selector: '[uiYearCalendarYearGrid]',
  imports: [YearCalendarGridBody, YearCalendarGridRow, YearCalendarCell, YearCalendarYear],
  hostDirectives: [{ directive: CalendarYearGrid, inputs: ['offset', 'className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-year-grid', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <tbody uiYearCalendarGridBody>
        @for (row of grid.rows(); track $index) {
          <tr uiYearCalendarGridRow>
            @for (entry of row; track entry.year) {
              <td uiYearCalendarCell [year]="entry.year">
                <span uiYearCalendarYear></span>
              </td>
            }
          </tr>
        }
      </tbody>
    </ng-content>
  `,
})
class YearCalendarYearGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly grid = inject(CalendarYearGrid)
  protected readonly computedClass = computed(() => cn(yearCalendarGridClassName, this.userClass()))
}

/** `<h2 uiYearCalendarHeading [offset]="0">`: the page of years. */
@Directive({
  selector: '[uiYearCalendarHeading]',
  hostDirectives: [{ directive: CalendarHeading, inputs: ['offset', 'className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-heading', '[class]': 'computedClass()' },
})
class YearCalendarHeading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearCalendarHeadingClassName, this.userClass()),
  )
}

/** `<button uiYearCalendarPrevButton>`: a ghost button with lucide's ChevronLeft unless it has content. */
@Component({
  selector: '[uiYearCalendarPrevButton]',
  hostDirectives: [{ directive: CalendarPrevButton, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-prev-button', '[class]': 'computedClass()' },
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
class YearCalendarPrevButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = yearCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant() }),
      yearCalendarNavButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiYearCalendarNextButton>`: a ghost button with lucide's ChevronRight unless it has content. */
@Component({
  selector: '[uiYearCalendarNextButton]',
  hostDirectives: [{ directive: CalendarNextButton, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-calendar-next-button', '[class]': 'computedClass()' },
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
class YearCalendarNextButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = yearCalendarNavIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant() }),
      yearCalendarNavButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<div uiYearCalendarContent>`: the previous and next buttons, the heading and the grid of years. */
@Component({
  selector: '[uiYearCalendarContent]',
  imports: [
    YearCalendarPrevButton,
    YearCalendarNextButton,
    YearCalendarHeading,
    YearCalendarYearGrid,
  ],
  host: { 'data-slot': 'year-calendar-page', '[class]': 'pageClassName' },
  template: `
    <div data-slot="year-calendar-nav" [class]="navClassName">
      <button uiYearCalendarPrevButton [variant]="buttonVariant()"></button>
      <button uiYearCalendarNextButton [variant]="buttonVariant()"></button>
    </div>
    <h2 uiYearCalendarHeading></h2>
    <table uiYearCalendarYearGrid></table>
  `,
})
class YearCalendarContent {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')

  protected readonly pageClassName = yearCalendarPageClassName
  protected readonly navClassName = yearCalendarNavClassName
}

/**
 * `<div uiYearCalendar aria-label="Graduation year">`: the Root with the year calendar's classes.
 * Content inside it replaces the header and the grid.
 */
@Component({
  selector: '[uiYearCalendar]',
  imports: [YearCalendarContent],
  hostDirectives: [
    {
      directive: YearCalendarRoot,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'multiple',
        'maxSelected',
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
  host: { 'data-slot': 'year-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiYearCalendarContent [buttonVariant]="buttonVariant()"></div>
    </ng-content>
  `,
})
class YearCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarClassName, this.userClass()))
}

export {
  YearCalendar,
  YearCalendarCell,
  YearCalendarContent,
  YearCalendarGridBody,
  YearCalendarGridRow,
  YearCalendarHeading,
  YearCalendarNextButton,
  YearCalendarPrevButton,
  YearCalendarYear,
  YearCalendarYearGrid,
}
