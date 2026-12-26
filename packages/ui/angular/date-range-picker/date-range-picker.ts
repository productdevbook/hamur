import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DatePickerCalendar as DateRangePickerCalendarPrimitive,
  DatePickerClose as DateRangePickerClosePrimitive,
  DatePickerPopup as DateRangePickerPopupPrimitive,
  DatePickerPortal as DateRangePickerPortalPrimitive,
  DatePickerPositioner as DateRangePickerPositionerPrimitive,
  DatePickerPreset as DateRangePickerPresetPrimitive,
  DatePickerTrigger as DateRangePickerTriggerPrimitive,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateRangePickerClear as DateRangePickerClearPrimitive,
  DateRangePickerControl as DateRangePickerControlPrimitive,
  DateRangePickerInput as DateRangePickerInputPrimitive,
  DateRangePickerRoot,
  DateRangePickerSeparator as DateRangePickerSeparatorPrimitive,
} from '@hamur/ui-angular/date-range-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import { calendarClassName } from '../../styles/calendar.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../../styles/date-picker.ts'
import {
  dateRangePickerControlClassName,
  dateRangePickerInputClassName,
  dateRangePickerSeparatorClassName,
} from '../../styles/date-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { CalendarContent } from '../calendar/calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/date-picker` with every input and output passed through. The popup is
// written as `<ng-template uiDateRangePickerPortal>` > `uiDateRangePickerPositioner` > `uiDateRangePickerPopup`.

/** On an `ng-container`, as `DatePicker.Root` has no element: `<ng-container uiDateRangePicker>`. */
@Directive({
  selector: '[uiDateRangePicker]',
  hostDirectives: [
    {
      directive: DateRangePickerRoot,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'value',
        'defaultValue',
        'closeOnSelect',
        'min',
        'max',
        'isDateUnavailable',
        'isDateDisabled',
        'locale',
        'firstDayOfWeek',
        'visibleMonth',
        'visibleMonths',
        'pageBehavior',
        'fixedWeeks',
        'view',
        'defaultView',
        'views',
        'columns',
        'yearsPerPage',
        'today',
        'timeZone',
        'labels',
        'forceLeadingZeros',
        'placeholderValue',
        'autoAdvance',
        'segmentRole',
        'disabled',
        'readOnly',
        'required',
        'invalid',
        'name',
        'form',
        'inputRef',
      ],
      outputs: [
        'valueChange',
        'visibleMonthChange',
        'viewChange',
        'incompleteChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class DateRangePicker {}

/** `<div uiDateRangePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiDateRangePickerControl]',
  hostDirectives: [
    { directive: DateRangePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-range-picker-control', '[class]': 'computedClass()' },
})
class DateRangePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerControlClassName, dateRangePickerControlClassName, this.userClass()),
  )
}

/** `<input uiDateRangePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiDateRangePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'date-range-picker-segment', '[class]': 'computedClass()' },
})
class DateRangePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiDateRangePickerInput type="end">`: one end of the range. It is a date field of its own
 * whose segments `uiDateRangePickerSegment` draws unless the element has content of its own.
 */
@Component({
  selector: '[uiDateRangePickerInput]',
  imports: [DateFieldInput, DateFieldInputContent, DateRangePickerSegment],
  hostDirectives: [
    { directive: DateRangePickerInputPrimitive, inputs: ['type', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-range-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div hamurDateFieldInput [class]="fieldClassName">
        <ng-template hamurDateFieldInputContent let-segments>
          @for (segment of segments; track segment.index) {
            @if (segment.editable) {
              <input uiDateRangePickerSegment [segment]="segment" />
            } @else {
              <span uiDateRangePickerSegment [segment]="segment"></span>
            }
          }
        </ng-template>
      </div>
    </ng-content>
  `,
})
class DateRangePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly fieldClassName = dateRangePickerInputClassName
  protected readonly computedClass = computed(() =>
    cn(dateRangePickerInputClassName, this.userClass()),
  )
}

/** `<span uiDateRangePickerSeparator>`: an en dash unless it has content. */
@Component({
  selector: '[uiDateRangePickerSeparator]',
  hostDirectives: [
    { directive: DateRangePickerSeparatorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-range-picker-separator', '[class]': 'computedClass()' },
  template: `<ng-content>–</ng-content>`,
})
class DateRangePickerSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(dateRangePickerSeparatorClassName, this.userClass()),
  )
}

/** `<button uiDateRangePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiDateRangePickerClear]',
  hostDirectives: [{ directive: DateRangePickerClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-range-picker-clear', '[class]': 'computedClass()' },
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
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class DateRangePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      datePickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiDateRangePickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiDateRangePickerTrigger]',
  hostDirectives: [
    {
      directive: DateRangePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-range-picker-trigger', '[class]': 'computedClass()' },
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
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
      </svg>
    </ng-content>
  `,
})
class DateRangePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      datePickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiDateRangePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiDateRangePickerPortal]',
  hostDirectives: [
    {
      directive: DateRangePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class DateRangePickerPortal {}

/** `<div uiDateRangePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiDateRangePickerPositioner]',
  hostDirectives: [
    {
      directive: DateRangePickerPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  providers: [provideDefaultInputs(PopoverPositioner, { align: 'start', sideOffset: 4 })],
  host: { 'data-slot': 'date-range-picker-positioner', '[class]': 'computedClass()' },
})
class DateRangePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiDateRangePickerPopup>` inside `uiDateRangePickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiDateRangePickerPopup]',
  hostDirectives: [
    {
      directive: DateRangePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-range-picker-popup', '[class]': 'computedClass()' },
})
class DateRangePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, datePickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiDateRangePickerCalendar [months]="2">`: the calendar of the popup with `calendar`'s classes
 * and its header and grids unless it has content of its own. `months` is the Root's
 * `visibleMonths` unless set.
 */
@Component({
  selector: '[uiDateRangePickerCalendar]',
  imports: [CalendarContent],
  hostDirectives: [
    { directive: DateRangePickerCalendarPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-range-picker-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div
        uiCalendarContent
        [views]="picker.views() !== undefined"
        [months]="months() ?? picker.visibleMonths()"
        [buttonVariant]="buttonVariant()"
        [showOutsideDays]="showOutsideDays()"
      ></div>
    </ng-content>
  `,
})
class DateRangePickerCalendar {
  readonly months = input<number | undefined>(undefined)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly showOutsideDays = input(true)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly picker = inject(DateRangePickerRoot)
  protected readonly computedClass = computed(() => cn(calendarClassName, this.userClass()))
}

/** `<button uiDateRangePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiDateRangePickerPreset]',
  hostDirectives: [
    {
      directive: DateRangePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-range-picker-preset', '[class]': 'computedClass()' },
})
class DateRangePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      datePickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiDateRangePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiDateRangePickerClose]',
  hostDirectives: [
    {
      directive: DateRangePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-range-picker-close', '[class]': 'computedClass()' },
})
class DateRangePickerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'outline', size: 'sm' }),
      datePickerCloseClassName,
      this.userClass(),
    ),
  )
}

export {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerClose,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerPreset,
  DateRangePickerSegment,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
}
