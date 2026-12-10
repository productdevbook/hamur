import { Component, Directive, computed, input } from '@angular/core'
import {
  DatePickerCalendar as YearRangePickerCalendarPrimitive,
  DatePickerClose as YearRangePickerClosePrimitive,
  DatePickerPopup as YearRangePickerPopupPrimitive,
  DatePickerPortal as YearRangePickerPortalPrimitive,
  DatePickerPositioner as YearRangePickerPositionerPrimitive,
  DatePickerPreset as YearRangePickerPresetPrimitive,
  DatePickerTrigger as YearRangePickerTriggerPrimitive,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateRangePickerClear as YearRangePickerClearPrimitive,
  DateRangePickerControl as YearRangePickerControlPrimitive,
  DateRangePickerInput as YearRangePickerInputPrimitive,
  YearRangePickerRoot,
  DateRangePickerSeparator as YearRangePickerSeparatorPrimitive,
} from '@hamur/ui-angular/year-range-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../../styles/year-picker.ts'
import {
  yearRangePickerControlClassName,
  yearRangePickerInputClassName,
  yearRangePickerSeparatorClassName,
} from '../../styles/year-range-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { YearCalendarContent } from '../year-calendar/year-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/year-picker` with every input and output passed through. The popup is
// written as `<ng-template uiYearRangePickerPortal>` > `uiYearRangePickerPositioner` > `uiYearRangePickerPopup`.

/** On an `ng-container`, as `YearRangePicker.Root` has no element: `<ng-container uiYearRangePicker>`. */
@Directive({
  selector: '[uiYearRangePicker]',
  hostDirectives: [
    {
      directive: YearRangePickerRoot,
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
        'isYearUnavailable',
        'isYearDisabled',
        'locale',
        'visibleYear',
        'defaultVisibleYear',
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
        'incompleteChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class YearRangePicker {}

/** `<div uiYearRangePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiYearRangePickerControl]',
  hostDirectives: [
    { directive: YearRangePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-range-picker-control', '[class]': 'computedClass()' },
})
class YearRangePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearPickerControlClassName, yearRangePickerControlClassName, this.userClass()),
  )
}

/** `<input uiYearRangePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiYearRangePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'year-range-picker-segment', '[class]': 'computedClass()' },
})
class YearRangePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearPickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiYearRangePickerInput type="end">`: one end of the range. It is a date field of its own
 * whose segments `uiYearRangePickerSegment` draws unless the element has content of its own.
 */
@Component({
  selector: '[uiYearRangePickerInput]',
  imports: [DateFieldInput, DateFieldInputContent, YearRangePickerSegment],
  hostDirectives: [
    { directive: YearRangePickerInputPrimitive, inputs: ['type', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-range-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div hamurDateFieldInput [class]="fieldClassName">
        <ng-template hamurDateFieldInputContent let-segments>
          @for (segment of segments; track segment.index) {
            @if (segment.editable) {
              <input uiYearRangePickerSegment [segment]="segment" />
            } @else {
              <span uiYearRangePickerSegment [segment]="segment"></span>
            }
          }
        </ng-template>
      </div>
    </ng-content>
  `,
})
class YearRangePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly fieldClassName = yearRangePickerInputClassName
  protected readonly computedClass = computed(() =>
    cn(yearRangePickerInputClassName, this.userClass()),
  )
}

/** `<span uiYearRangePickerSeparator>`: an en dash unless it has content. */
@Component({
  selector: '[uiYearRangePickerSeparator]',
  hostDirectives: [
    { directive: YearRangePickerSeparatorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-range-picker-separator', '[class]': 'computedClass()' },
  template: `<ng-content>–</ng-content>`,
})
class YearRangePickerSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearRangePickerSeparatorClassName, this.userClass()),
  )
}

/** `<button uiYearRangePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiYearRangePickerClear]',
  hostDirectives: [{ directive: YearRangePickerClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-range-picker-clear', '[class]': 'computedClass()' },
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
class YearRangePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      yearPickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiYearRangePickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiYearRangePickerTrigger]',
  hostDirectives: [
    {
      directive: YearRangePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-range-picker-trigger', '[class]': 'computedClass()' },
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
class YearRangePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      yearPickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiYearRangePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiYearRangePickerPortal]',
  hostDirectives: [
    {
      directive: YearRangePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class YearRangePickerPortal {}

/** `<div uiYearRangePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiYearRangePickerPositioner]',
  hostDirectives: [
    {
      directive: YearRangePickerPositionerPrimitive,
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
  host: { 'data-slot': 'year-range-picker-positioner', '[class]': 'computedClass()' },
})
class YearRangePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiYearRangePickerPopup>` inside `uiYearRangePickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiYearRangePickerPopup]',
  hostDirectives: [
    {
      directive: YearRangePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-range-picker-popup', '[class]': 'computedClass()' },
})
class YearRangePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, yearPickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiYearRangePickerCalendar>`: the calendar of the popup with `year-calendar`'s classes and its header
 * and grid unless it has content of its own.
 */
@Component({
  selector: '[uiYearRangePickerCalendar]',
  imports: [YearCalendarContent],
  hostDirectives: [
    { directive: YearRangePickerCalendarPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-range-picker-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiYearCalendarContent [buttonVariant]="buttonVariant()"></div>
    </ng-content>
  `,
})
class YearRangePickerCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarClassName, this.userClass()))
}

/** `<button uiYearRangePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiYearRangePickerPreset]',
  hostDirectives: [
    {
      directive: YearRangePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-range-picker-preset', '[class]': 'computedClass()' },
})
class YearRangePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      yearPickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiYearRangePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiYearRangePickerClose]',
  hostDirectives: [
    {
      directive: YearRangePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-range-picker-close', '[class]': 'computedClass()' },
})
class YearRangePickerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'outline', size: 'sm' }),
      yearPickerCloseClassName,
      this.userClass(),
    ),
  )
}

export {
  YearRangePicker,
  YearRangePickerCalendar,
  YearRangePickerClear,
  YearRangePickerClose,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerPopup,
  YearRangePickerPortal,
  YearRangePickerPositioner,
  YearRangePickerPreset,
  YearRangePickerSegment,
  YearRangePickerSeparator,
  YearRangePickerTrigger,
}
