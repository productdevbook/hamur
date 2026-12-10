import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DatePickerCalendar as MonthRangePickerCalendarPrimitive,
  DatePickerClose as MonthRangePickerClosePrimitive,
  DatePickerPopup as MonthRangePickerPopupPrimitive,
  DatePickerPortal as MonthRangePickerPortalPrimitive,
  DatePickerPositioner as MonthRangePickerPositionerPrimitive,
  DatePickerPreset as MonthRangePickerPresetPrimitive,
  DatePickerTrigger as MonthRangePickerTriggerPrimitive,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateRangePickerClear as MonthRangePickerClearPrimitive,
  DateRangePickerControl as MonthRangePickerControlPrimitive,
  DateRangePickerInput as MonthRangePickerInputPrimitive,
  MonthRangePickerRoot,
  DateRangePickerSeparator as MonthRangePickerSeparatorPrimitive,
} from '@hamur/ui-angular/month-range-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../../styles/month-picker.ts'
import {
  monthRangePickerControlClassName,
  monthRangePickerInputClassName,
  monthRangePickerSeparatorClassName,
} from '../../styles/month-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { MonthCalendarContent } from '../month-calendar/month-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/month-picker` with every input and output passed through. The popup is
// written as `<ng-template uiMonthRangePickerPortal>` > `uiMonthRangePickerPositioner` > `uiMonthRangePickerPopup`.

/** On an `ng-container`, as `MonthRangePicker.Root` has no element: `<ng-container uiMonthRangePicker>`. */
@Directive({
  selector: '[uiMonthRangePicker]',
  hostDirectives: [
    {
      directive: MonthRangePickerRoot,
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
        'isMonthUnavailable',
        'isMonthDisabled',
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
        'visibleYearChange',
        'viewChange',
        'incompleteChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class MonthRangePicker {}

/** `<div uiMonthRangePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiMonthRangePickerControl]',
  hostDirectives: [
    { directive: MonthRangePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-range-picker-control', '[class]': 'computedClass()' },
})
class MonthRangePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthPickerControlClassName, monthRangePickerControlClassName, this.userClass()),
  )
}

/** `<input uiMonthRangePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiMonthRangePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'month-range-picker-segment', '[class]': 'computedClass()' },
})
class MonthRangePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthPickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiMonthRangePickerInput type="end">`: one end of the range. It is a date field of its own
 * whose segments `uiMonthRangePickerSegment` draws unless the element has content of its own.
 */
@Component({
  selector: '[uiMonthRangePickerInput]',
  imports: [DateFieldInput, DateFieldInputContent, MonthRangePickerSegment],
  hostDirectives: [
    { directive: MonthRangePickerInputPrimitive, inputs: ['type', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-range-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div hamurDateFieldInput [class]="fieldClassName">
        <ng-template hamurDateFieldInputContent let-segments>
          @for (segment of segments; track segment.index) {
            @if (segment.editable) {
              <input uiMonthRangePickerSegment [segment]="segment" />
            } @else {
              <span uiMonthRangePickerSegment [segment]="segment"></span>
            }
          }
        </ng-template>
      </div>
    </ng-content>
  `,
})
class MonthRangePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly fieldClassName = monthRangePickerInputClassName
  protected readonly computedClass = computed(() =>
    cn(monthRangePickerInputClassName, this.userClass()),
  )
}

/** `<span uiMonthRangePickerSeparator>`: an en dash unless it has content. */
@Component({
  selector: '[uiMonthRangePickerSeparator]',
  hostDirectives: [
    { directive: MonthRangePickerSeparatorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-range-picker-separator', '[class]': 'computedClass()' },
  template: `<ng-content>–</ng-content>`,
})
class MonthRangePickerSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthRangePickerSeparatorClassName, this.userClass()),
  )
}

/** `<button uiMonthRangePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiMonthRangePickerClear]',
  hostDirectives: [{ directive: MonthRangePickerClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-range-picker-clear', '[class]': 'computedClass()' },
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
class MonthRangePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      monthPickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthRangePickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiMonthRangePickerTrigger]',
  hostDirectives: [
    {
      directive: MonthRangePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-range-picker-trigger', '[class]': 'computedClass()' },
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
class MonthRangePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      monthPickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiMonthRangePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiMonthRangePickerPortal]',
  hostDirectives: [
    {
      directive: MonthRangePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class MonthRangePickerPortal {}

/** `<div uiMonthRangePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiMonthRangePickerPositioner]',
  hostDirectives: [
    {
      directive: MonthRangePickerPositionerPrimitive,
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
  host: { 'data-slot': 'month-range-picker-positioner', '[class]': 'computedClass()' },
})
class MonthRangePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiMonthRangePickerPopup>` inside `uiMonthRangePickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiMonthRangePickerPopup]',
  hostDirectives: [
    {
      directive: MonthRangePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-range-picker-popup', '[class]': 'computedClass()' },
})
class MonthRangePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, monthPickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiMonthRangePickerCalendar [years]="2">`: the calendar of the popup with `month-calendar`'s classes
 * and its header and grids unless it has content of its own. `years` is the Root's
 * `visibleYears` unless set.
 */
@Component({
  selector: '[uiMonthRangePickerCalendar]',
  imports: [MonthCalendarContent],
  hostDirectives: [
    { directive: MonthRangePickerCalendarPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-range-picker-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div
        uiMonthCalendarContent
        [years]="years() ?? picker.visibleYears()"
        [buttonVariant]="buttonVariant()"
      ></div>
    </ng-content>
  `,
})
class MonthRangePickerCalendar {
  readonly years = input<number | undefined>(undefined)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly picker = inject(MonthRangePickerRoot)
  protected readonly computedClass = computed(() => cn(monthCalendarClassName, this.userClass()))
}

/** `<button uiMonthRangePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiMonthRangePickerPreset]',
  hostDirectives: [
    {
      directive: MonthRangePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-range-picker-preset', '[class]': 'computedClass()' },
})
class MonthRangePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      monthPickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthRangePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiMonthRangePickerClose]',
  hostDirectives: [
    {
      directive: MonthRangePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-range-picker-close', '[class]': 'computedClass()' },
})
class MonthRangePickerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'outline', size: 'sm' }),
      monthPickerCloseClassName,
      this.userClass(),
    ),
  )
}

export {
  MonthRangePicker,
  MonthRangePickerCalendar,
  MonthRangePickerClear,
  MonthRangePickerClose,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerPopup,
  MonthRangePickerPortal,
  MonthRangePickerPositioner,
  MonthRangePickerPreset,
  MonthRangePickerSegment,
  MonthRangePickerSeparator,
  MonthRangePickerTrigger,
}
