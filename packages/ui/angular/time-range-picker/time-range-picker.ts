import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DatePickerClose as DatePickerClosePrimitive,
  DatePickerPopup as DatePickerPopupPrimitive,
  DatePickerPortal as DatePickerPortalPrimitive,
  DatePickerPositioner as DatePickerPositionerPrimitive,
  DatePickerPreset as DatePickerPresetPrimitive,
  DatePickerTrigger as DatePickerTriggerPrimitive,
  DateRangePickerClear as DateRangePickerClearPrimitive,
  DateRangePickerControl as DateRangePickerControlPrimitive,
  DateRangePickerInput as DateRangePickerInputPrimitive,
  DateRangePickerSeparator as DateRangePickerSeparatorPrimitive,
  TimePickerColumn as TimePickerColumnPrimitive,
  TimePickerColumnLabel as TimePickerColumnLabelPrimitive,
  TimePickerColumns as TimePickerColumnsPrimitive,
  TimePickerList as TimePickerListPrimitive,
  TimePickerOption as TimePickerOptionPrimitive,
  TimePickerOptions,
  TimeRangePickerRoot,
} from '@hamur/ui-angular/time-range-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import {
  datePickerClearClassName,
  datePickerControlClassName,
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
import {
  timePickerCloseClassName,
  timePickerColumnClassName,
  timePickerColumnLabelClassName,
  timePickerColumnsClassName,
  timePickerListClassName,
  timePickerOptionClassName,
  timePickerPopupClassName,
} from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/time-range-picker` with every input and output passed through. The popup is
// written as `<ng-template uiTimeRangePickerPortal>` > `uiTimeRangePickerPositioner` > `uiTimeRangePickerPopup`.

/** On an `ng-container`, as `TimeRangePicker.Root` has no element: `<ng-container uiTimeRangePicker>`. */
@Directive({
  selector: '[uiTimeRangePicker]',
  hostDirectives: [
    {
      directive: TimeRangePickerRoot,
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
        'isTimeUnavailable',
        'locale',
        'now',
        'labels',
        'hourCycle',
        'granularity',
        'step',
        'forceLeadingZeros',
        'placeholderValue',
        'autoAdvance',
        'segmentRole',
        'overnight',
        'disabled',
        'readOnly',
        'required',
        'invalid',
        'name',
        'form',
        'inputRef',
      ],
      outputs: ['valueChange', 'incompleteChange', 'openChange', 'openChangeComplete'],
    },
  ],
})
class TimeRangePicker {}

/** `<div uiTimeRangePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiTimeRangePickerControl]',
  hostDirectives: [
    { directive: DateRangePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-range-picker-control', '[class]': 'computedClass()' },
})
class TimeRangePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerControlClassName, dateRangePickerControlClassName, this.userClass()),
  )
}

/** `<input uiTimeRangePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiTimeRangePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'time-range-picker-segment', '[class]': 'computedClass()' },
})
class TimeRangePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiTimeRangePickerInput type="end">`: one end of the range. It is a time field of its own whose
 * segments `uiTimeRangePickerSegment` draws unless the element has content of its own.
 */
@Component({
  selector: '[uiTimeRangePickerInput]',
  imports: [DateFieldInput, DateFieldInputContent, TimeRangePickerSegment],
  hostDirectives: [
    { directive: DateRangePickerInputPrimitive, inputs: ['type', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-range-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div hamurDateFieldInput [class]="fieldClassName">
        <ng-template hamurDateFieldInputContent let-segments>
          @for (segment of segments; track segment.index) {
            @if (segment.editable) {
              <input uiTimeRangePickerSegment [segment]="segment" />
            } @else {
              <span uiTimeRangePickerSegment [segment]="segment"></span>
            }
          }
        </ng-template>
      </div>
    </ng-content>
  `,
})
class TimeRangePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly fieldClassName = dateRangePickerInputClassName

  protected readonly computedClass = computed(() =>
    cn(dateRangePickerInputClassName, this.userClass()),
  )
}

/** `<span uiTimeRangePickerSeparator>`: an en dash unless it has content. */
@Component({
  selector: '[uiTimeRangePickerSeparator]',
  hostDirectives: [
    { directive: DateRangePickerSeparatorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-range-picker-separator', '[class]': 'computedClass()' },
  template: `<ng-content>–</ng-content>`,
})
class TimeRangePickerSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(dateRangePickerSeparatorClassName, this.userClass()),
  )
}

/** `<button uiTimeRangePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiTimeRangePickerClear]',
  hostDirectives: [{ directive: DateRangePickerClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-range-picker-clear', '[class]': 'computedClass()' },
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
class TimeRangePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      datePickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTimeRangePickerTrigger>`: a ghost icon button with lucide's Clock unless it has content. */
@Component({
  selector: '[uiTimeRangePickerTrigger]',
  hostDirectives: [
    {
      directive: DatePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-trigger', '[class]': 'computedClass()' },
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
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </svg>
    </ng-content>
  `,
})
class TimeRangePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      datePickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiTimeRangePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiTimeRangePickerPortal]',
  hostDirectives: [
    {
      directive: DatePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class TimeRangePickerPortal {}

/** `<div uiTimeRangePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiTimeRangePickerPositioner]',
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
  host: { 'data-slot': 'time-range-picker-positioner', '[class]': 'computedClass()' },
})
class TimeRangePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiTimeRangePickerPopup>` inside `uiTimeRangePickerPositioner`: `popover`'s content around the times. */
@Directive({
  selector: '[uiTimeRangePickerPopup]',
  hostDirectives: [
    {
      directive: DatePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-popup', '[class]': 'computedClass()' },
})
class TimeRangePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, timePickerPopupClassName, this.userClass()),
  )
}

/** `<div uiTimeRangePickerOption [option]="option">`: one time, labelled with its text unless it has content. */
@Component({
  selector: '[uiTimeRangePickerOption]',
  hostDirectives: [
    { directive: TimePickerOptionPrimitive, inputs: ['option', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-range-picker-option', '[class]': 'computedClass()' },
  template: `<ng-content>{{ primitive.option()?.label }}</ng-content>`,
})
class TimeRangePickerOption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly primitive = inject(TimePickerOptionPrimitive)

  protected readonly computedClass = computed(() => cn(timePickerOptionClassName, this.userClass()))
}

/** `<div uiTimeRangePickerList>`: a listbox of the times, with an option per time unless it has content. */
@Component({
  selector: '[uiTimeRangePickerList]',
  imports: [TimePickerOptions, TimeRangePickerOption],
  hostDirectives: [
    {
      directive: TimePickerListPrimitive,
      inputs: ['step', 'hideUnavailable', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-list', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurTimePickerOptions let-options>
        @for (option of options; track option.key) {
          <div uiTimeRangePickerOption [option]="option"></div>
        }
      </ng-template>
    </ng-content>
  `,
})
class TimeRangePickerList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timePickerListClassName, this.userClass()))
}

/** `<div uiTimeRangePickerColumns>`: the group of columns, one `uiTimeRangePickerColumn` per segment. */
@Directive({
  selector: '[uiTimeRangePickerColumns]',
  hostDirectives: [{ directive: TimePickerColumnsPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-range-picker-columns', '[class]': 'computedClass()' },
})
class TimeRangePickerColumns {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(timePickerColumnsClassName, this.userClass()),
  )
}

/** `<div uiTimeRangePickerColumn type="hour">`: a listbox of one segment's values, an option per value unless it has content. */
@Component({
  selector: '[uiTimeRangePickerColumn]',
  imports: [TimePickerOptions, TimeRangePickerOption],
  hostDirectives: [
    {
      directive: TimePickerColumnPrimitive,
      inputs: ['type', 'step', 'hideUnavailable', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-column', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurTimePickerOptions let-options>
        @for (option of options; track option.key) {
          <div uiTimeRangePickerOption [option]="option"></div>
        }
      </ng-template>
    </ng-content>
  `,
})
class TimeRangePickerColumn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timePickerColumnClassName, this.userClass()))
}

/** `<div uiTimeRangePickerColumnLabel type="hour">`: the visible heading of a column. */
@Directive({
  selector: '[uiTimeRangePickerColumnLabel]',
  hostDirectives: [
    { directive: TimePickerColumnLabelPrimitive, inputs: ['type', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-range-picker-column-label', '[class]': 'computedClass()' },
})
class TimeRangePickerColumnLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(timePickerColumnLabelClassName, this.userClass()),
  )
}

/** `<button uiTimeRangePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiTimeRangePickerPreset]',
  hostDirectives: [
    {
      directive: DatePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-preset', '[class]': 'computedClass()' },
})
class TimeRangePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      datePickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTimeRangePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiTimeRangePickerClose]',
  hostDirectives: [
    {
      directive: DatePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-range-picker-close', '[class]': 'computedClass()' },
})
class TimeRangePickerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'outline', size: 'sm' }),
      timePickerCloseClassName,
      this.userClass(),
    ),
  )
}

export {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerClose,
  TimeRangePickerColumn,
  TimeRangePickerColumnLabel,
  TimeRangePickerColumns,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerOption,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerPreset,
  TimeRangePickerSegment,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
}
