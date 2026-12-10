import { Component, Directive, computed, input } from '@angular/core'
import {
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
  DatePickerCalendar as YearPickerCalendarPrimitive,
  DatePickerClose as YearPickerClosePrimitive,
  DatePickerControl as YearPickerControlPrimitive,
  DatePickerPopup as YearPickerPopupPrimitive,
  DatePickerPortal as YearPickerPortalPrimitive,
  DatePickerPositioner as YearPickerPositionerPrimitive,
  DatePickerPreset as YearPickerPresetPrimitive,
  YearPickerRoot,
  DatePickerTrigger as YearPickerTriggerPrimitive,
} from '@hamur/ui-angular/year-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  yearPickerClearClassName,
  yearPickerCloseClassName,
  yearPickerControlClassName,
  yearPickerInputClassName,
  yearPickerPopupClassName,
  yearPickerPresetClassName,
  yearPickerSegmentClassName,
  yearPickerTriggerClassName,
} from '../../styles/year-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { yearCalendarClassName } from '../../styles/year-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { YearCalendarContent } from '../year-calendar/year-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/year-picker` with every input and output passed through. The popup is
// written as `<ng-template uiYearPickerPortal>` > `uiYearPickerPositioner` > `uiYearPickerPopup`.

/** On an `ng-container`, as `YearPicker.Root` has no element: `<ng-container uiYearPicker>`. */
@Directive({
  selector: '[uiYearPicker]',
  hostDirectives: [
    {
      directive: YearPickerRoot,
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
        'autoComplete',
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
class YearPicker {}

/** `<div uiYearPickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiYearPickerControl]',
  hostDirectives: [
    { directive: YearPickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-picker-control', '[class]': 'computedClass()' },
})
class YearPickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearPickerControlClassName, this.userClass()),
  )
}

/** `<input uiYearPickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiYearPickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'year-picker-segment', '[class]': 'computedClass()' },
})
class YearPickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(yearPickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiYearPickerInput>`: the segments in the locale's order, drawn by `uiYearPickerSegment`
 * unless it has content of its own.
 */
@Component({
  selector: '[uiYearPickerInput]',
  imports: [DateFieldInputContent, YearPickerSegment],
  hostDirectives: [{ directive: DateFieldInput, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurDateFieldInputContent let-segments>
        @for (segment of segments; track segment.index) {
          @if (segment.editable) {
            <input uiYearPickerSegment [segment]="segment" />
          } @else {
            <span uiYearPickerSegment [segment]="segment"></span>
          }
        }
      </ng-template>
    </ng-content>
  `,
})
class YearPickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearPickerInputClassName, this.userClass()))
}

/** `<button uiYearPickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiYearPickerClear]',
  hostDirectives: [{ directive: DateFieldClear, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-picker-clear', '[class]': 'computedClass()' },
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
class YearPickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      yearPickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiYearPickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiYearPickerTrigger]',
  hostDirectives: [
    {
      directive: YearPickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-picker-trigger', '[class]': 'computedClass()' },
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
class YearPickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      yearPickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiYearPickerPortal>`. */
@Directive({
  selector: 'ng-template[uiYearPickerPortal]',
  hostDirectives: [
    {
      directive: YearPickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class YearPickerPortal {}

/** `<div uiYearPickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiYearPickerPositioner]',
  hostDirectives: [
    {
      directive: YearPickerPositionerPrimitive,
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
  host: { 'data-slot': 'year-picker-positioner', '[class]': 'computedClass()' },
})
class YearPickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiYearPickerPopup>` inside `uiYearPickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiYearPickerPopup]',
  hostDirectives: [
    {
      directive: YearPickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-picker-popup', '[class]': 'computedClass()' },
})
class YearPickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, yearPickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiYearPickerCalendar>`: the calendar of the popup with `year-calendar`'s classes and its header
 * and grid unless it has content of its own.
 */
@Component({
  selector: '[uiYearPickerCalendar]',
  imports: [YearCalendarContent],
  hostDirectives: [{ directive: YearPickerCalendarPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-picker-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiYearCalendarContent [buttonVariant]="buttonVariant()"></div>
    </ng-content>
  `,
})
class YearPickerCalendar {
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearCalendarClassName, this.userClass()))
}

/** `<button uiYearPickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiYearPickerPreset]',
  hostDirectives: [
    {
      directive: YearPickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-picker-preset', '[class]': 'computedClass()' },
})
class YearPickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      yearPickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiYearPickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiYearPickerClose]',
  hostDirectives: [
    {
      directive: YearPickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'year-picker-close', '[class]': 'computedClass()' },
})
class YearPickerClose {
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
  YearPicker,
  YearPickerCalendar,
  YearPickerClear,
  YearPickerClose,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerPreset,
  YearPickerSegment,
  YearPickerTrigger,
}
