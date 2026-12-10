import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
  DatePickerCalendar as MonthPickerCalendarPrimitive,
  DatePickerClose as MonthPickerClosePrimitive,
  DatePickerControl as MonthPickerControlPrimitive,
  DatePickerPopup as MonthPickerPopupPrimitive,
  DatePickerPortal as MonthPickerPortalPrimitive,
  DatePickerPositioner as MonthPickerPositionerPrimitive,
  DatePickerPreset as MonthPickerPresetPrimitive,
  MonthPickerRoot,
  DatePickerTrigger as MonthPickerTriggerPrimitive,
} from '@hamur/ui-angular/month-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  monthPickerClearClassName,
  monthPickerCloseClassName,
  monthPickerControlClassName,
  monthPickerInputClassName,
  monthPickerPopupClassName,
  monthPickerPresetClassName,
  monthPickerSegmentClassName,
  monthPickerTriggerClassName,
} from '../../styles/month-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { monthCalendarClassName } from '../../styles/month-calendar.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'
import { MonthCalendarContent } from '../month-calendar/month-calendar.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/month-picker` with every input and output passed through. The popup is
// written as `<ng-template uiMonthPickerPortal>` > `uiMonthPickerPositioner` > `uiMonthPickerPopup`.

/** On an `ng-container`, as `MonthPicker.Root` has no element: `<ng-container uiMonthPicker>`. */
@Directive({
  selector: '[uiMonthPicker]',
  hostDirectives: [
    {
      directive: MonthPickerRoot,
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
        'autoComplete',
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
class MonthPicker {}

/** `<div uiMonthPickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiMonthPickerControl]',
  hostDirectives: [
    { directive: MonthPickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-picker-control', '[class]': 'computedClass()' },
})
class MonthPickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthPickerControlClassName, this.userClass()),
  )
}

/** `<input uiMonthPickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiMonthPickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'month-picker-segment', '[class]': 'computedClass()' },
})
class MonthPickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthPickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiMonthPickerInput>`: the segments in the locale's order, drawn by `uiMonthPickerSegment`
 * unless it has content of its own.
 */
@Component({
  selector: '[uiMonthPickerInput]',
  imports: [DateFieldInputContent, MonthPickerSegment],
  hostDirectives: [{ directive: DateFieldInput, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurDateFieldInputContent let-segments>
        @for (segment of segments; track segment.index) {
          @if (segment.editable) {
            <input uiMonthPickerSegment [segment]="segment" />
          } @else {
            <span uiMonthPickerSegment [segment]="segment"></span>
          }
        }
      </ng-template>
    </ng-content>
  `,
})
class MonthPickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(monthPickerInputClassName, this.userClass()))
}

/** `<button uiMonthPickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiMonthPickerClear]',
  hostDirectives: [{ directive: DateFieldClear, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-picker-clear', '[class]': 'computedClass()' },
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
class MonthPickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      monthPickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthPickerTrigger>`: a ghost icon button with lucide's Calendar unless it has content. */
@Component({
  selector: '[uiMonthPickerTrigger]',
  hostDirectives: [
    {
      directive: MonthPickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-picker-trigger', '[class]': 'computedClass()' },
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
class MonthPickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      monthPickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiMonthPickerPortal>`. */
@Directive({
  selector: 'ng-template[uiMonthPickerPortal]',
  hostDirectives: [
    {
      directive: MonthPickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class MonthPickerPortal {}

/** `<div uiMonthPickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiMonthPickerPositioner]',
  hostDirectives: [
    {
      directive: MonthPickerPositionerPrimitive,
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
  host: { 'data-slot': 'month-picker-positioner', '[class]': 'computedClass()' },
})
class MonthPickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiMonthPickerPopup>` inside `uiMonthPickerPositioner`: `popover`'s content, `w-auto p-0`. */
@Directive({
  selector: '[uiMonthPickerPopup]',
  hostDirectives: [
    {
      directive: MonthPickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-picker-popup', '[class]': 'computedClass()' },
})
class MonthPickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, monthPickerPopupClassName, this.userClass()),
  )
}

/**
 * `<div uiMonthPickerCalendar [years]="2">`: the calendar of the popup with `month-calendar`'s classes
 * and its header and grids unless it has content of its own. `years` is the Root's
 * `visibleYears` unless set.
 */
@Component({
  selector: '[uiMonthPickerCalendar]',
  imports: [MonthCalendarContent],
  hostDirectives: [{ directive: MonthPickerCalendarPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-picker-calendar', '[class]': 'computedClass()' },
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
class MonthPickerCalendar {
  readonly years = input<number | undefined>(undefined)
  readonly buttonVariant = input<ButtonVariants['variant']>('ghost')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly picker = inject(MonthPickerRoot)
  protected readonly computedClass = computed(() => cn(monthCalendarClassName, this.userClass()))
}

/** `<button uiMonthPickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiMonthPickerPreset]',
  hostDirectives: [
    {
      directive: MonthPickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-picker-preset', '[class]': 'computedClass()' },
})
class MonthPickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      monthPickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiMonthPickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiMonthPickerClose]',
  hostDirectives: [
    {
      directive: MonthPickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'month-picker-close', '[class]': 'computedClass()' },
})
class MonthPickerClose {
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
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerClear,
  MonthPickerClose,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerPreset,
  MonthPickerSegment,
  MonthPickerTrigger,
}
