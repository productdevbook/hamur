import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
  DatePickerCalendar as DatePickerCalendarPrimitive,
  DatePickerClose as DatePickerClosePrimitive,
  DatePickerControl as DatePickerControlPrimitive,
  DatePickerPopup as DatePickerPopupPrimitive,
  DatePickerPortal as DatePickerPortalPrimitive,
  DatePickerPositioner as DatePickerPositionerPrimitive,
  DatePickerPreset as DatePickerPresetPrimitive,
  DatePickerRoot,
  DatePickerTrigger as DatePickerTriggerPrimitive,
} from '@hamur/ui-angular/date-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import { calendarClassName } from '../../styles/calendar.ts'
import {
  datePickerClearClassName,
  datePickerCloseClassName,
  datePickerControlClassName,
  datePickerInputClassName,
  datePickerPopupClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../../styles/date-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { CalendarContent } from '../calendar/calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/date-picker` with every input and output passed through. The popup is
// written as `<ng-template uiDatePickerPortal>` > `uiDatePickerPositioner` > `uiDatePickerPopup`.

/** On an `ng-container`, as `DatePicker.Root` has no element: `<ng-container uiDatePicker>`. */
@Directive({
  selector: '[uiDatePicker]',
  hostDirectives: [
    {
      directive: DatePickerRoot,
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
        'autoComplete',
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
class DatePicker {}

/** `<div uiDatePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiDatePickerControl]',
  hostDirectives: [
    { directive: DatePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-picker-control', '[class]': 'computedClass()' },
})
class DatePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerControlClassName, this.userClass()),
  )
}

/** `<input uiDatePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiDatePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'date-picker-segment', '[class]': 'computedClass()' },
})
class DatePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiDatePickerInput>`: the segments in the locale's order, drawn by `uiDatePickerSegment`
 * unless it has content of its own.
 */
@Component({
  selector: '[uiDatePickerInput]',
  imports: [DateFieldInputContent, DatePickerSegment],
  hostDirectives: [{ directive: DateFieldInput, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurDateFieldInputContent let-segments>
        @for (segment of segments; track segment.index) {
          @if (segment.editable) {
            <input uiDatePickerSegment [segment]="segment" />
          } @else {
            <span uiDatePickerSegment [segment]="segment"></span>
          }
        }
      </ng-template>
    </ng-content>
  `,
})
class DatePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(datePickerInputClassName, this.userClass()))
}

/** `<button uiDatePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiDatePickerClear]',
  hostDirectives: [{ directive: DateFieldClear, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-picker-clear', '[class]': 'computedClass()' },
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
class DatePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      datePickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiDatePickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiDatePickerTrigger]',
  hostDirectives: [
    {
      directive: DatePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-picker-trigger', '[class]': 'computedClass()' },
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
class DatePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      datePickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiDatePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiDatePickerPortal]',
  hostDirectives: [
    {
      directive: DatePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class DatePickerPortal {}

/** `<div uiDatePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiDatePickerPositioner]',
  hostDirectives: [
    {
      directive: DatePickerPositionerPrimitive,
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
  host: { 'data-slot': 'date-picker-positioner', '[class]': 'computedClass()' },
})
class DatePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiDatePickerPopup>` inside `uiDatePickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiDatePickerPopup]',
  hostDirectives: [
    {
      directive: DatePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-picker-popup', '[class]': 'computedClass()' },
})
class DatePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, datePickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiDatePickerCalendar [months]="2">`: the calendar of the popup with `calendar`'s classes
 * and its header and grids unless it has content of its own. `months` is the Root's
 * `visibleMonths` unless set.
 */
@Component({
  selector: '[uiDatePickerCalendar]',
  imports: [CalendarContent],
  hostDirectives: [{ directive: DatePickerCalendarPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-picker-calendar', '[class]': 'computedClass()' },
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
class DatePickerCalendar {
  readonly months = input<number | undefined>(undefined)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly showOutsideDays = input(true)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly picker = inject(DatePickerRoot)
  protected readonly computedClass = computed(() => cn(calendarClassName, this.userClass()))
}

/** `<button uiDatePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiDatePickerPreset]',
  hostDirectives: [
    {
      directive: DatePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-picker-preset', '[class]': 'computedClass()' },
})
class DatePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      datePickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiDatePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiDatePickerClose]',
  hostDirectives: [
    {
      directive: DatePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'date-picker-close', '[class]': 'computedClass()' },
})
class DatePickerClose {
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
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerClose,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerSegment,
  DatePickerTrigger,
}
