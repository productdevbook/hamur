import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DatePickerClose as DatePickerClosePrimitive,
  DatePickerControl as DatePickerControlPrimitive,
  DatePickerPopup as DatePickerPopupPrimitive,
  DatePickerPortal as DatePickerPortalPrimitive,
  DatePickerPositioner as DatePickerPositionerPrimitive,
  DatePickerPreset as DatePickerPresetPrimitive,
  DatePickerTrigger as DatePickerTriggerPrimitive,
  TimePickerColumn as TimePickerColumnPrimitive,
  TimePickerColumnLabel as TimePickerColumnLabelPrimitive,
  TimePickerColumns as TimePickerColumnsPrimitive,
  TimePickerList as TimePickerListPrimitive,
  TimePickerOption as TimePickerOptionPrimitive,
  TimePickerOptions,
  TimePickerRoot,
} from '@hamur/ui-angular/time-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import {
  datePickerClearClassName,
  datePickerControlClassName,
  datePickerInputClassName,
  datePickerPresetClassName,
  datePickerSegmentClassName,
  datePickerTriggerClassName,
} from '../../styles/date-picker.ts'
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
// `@hamur/ui-angular/time-picker` with every input and output passed through. The popup is
// written as `<ng-template uiTimePickerPortal>` > `uiTimePickerPositioner` > `uiTimePickerPopup`.

/** On an `ng-container`, as `TimePicker.Root` has no element: `<ng-container uiTimePicker>`. */
@Directive({
  selector: '[uiTimePicker]',
  hostDirectives: [
    {
      directive: TimePickerRoot,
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
        'autoComplete',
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
class TimePicker {}

/** `<div uiTimePickerControl>`: the input's box, which holds the field and the trigger. */
@Directive({
  selector: '[uiTimePickerControl]',
  hostDirectives: [
    { directive: DatePickerControlPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-picker-control', '[class]': 'computedClass()' },
})
class TimePickerControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerControlClassName, this.userClass()),
  )
}

/** `<input uiTimePickerSegment [segment]="segment">`: one segment, a `span` for a literal. */
@Directive({
  selector: '[uiTimePickerSegment]',
  hostDirectives: [{ directive: DateFieldSegment, inputs: ['segment', 'className', 'styleFn'] }],
  host: { 'data-slot': 'time-picker-segment', '[class]': 'computedClass()' },
})
class TimePickerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(datePickerSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiTimePickerInput>`: the segments in the locale's order, drawn by `uiTimePickerSegment`
 * unless it has content of its own.
 */
@Component({
  selector: '[uiTimePickerInput]',
  imports: [DateFieldInputContent, TimePickerSegment],
  hostDirectives: [{ directive: DateFieldInput, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-picker-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurDateFieldInputContent let-segments>
        @for (segment of segments; track segment.index) {
          @if (segment.editable) {
            <input uiTimePickerSegment [segment]="segment" />
          } @else {
            <span uiTimePickerSegment [segment]="segment"></span>
          }
        }
      </ng-template>
    </ng-content>
  `,
})
class TimePickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(datePickerInputClassName, this.userClass()))
}

/** `<button uiTimePickerClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiTimePickerClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-picker-clear', '[class]': 'computedClass()' },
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
class TimePickerClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      datePickerClearClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTimePickerTrigger>`: a ghost icon button with lucide's Clock unless it has content. */
@Component({
  selector: '[uiTimePickerTrigger]',
  hostDirectives: [
    {
      directive: DatePickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-trigger', '[class]': 'computedClass()' },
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
class TimePickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      datePickerTriggerClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiTimePickerPortal>`. */
@Directive({
  selector: 'ng-template[uiTimePickerPortal]',
  hostDirectives: [
    {
      directive: DatePickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class TimePickerPortal {}

/** `<div uiTimePickerPositioner>`: aligned to the start of the control, `sideOffset` 4 unless bound. */
@Directive({
  selector: '[uiTimePickerPositioner]',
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
  host: { 'data-slot': 'time-picker-positioner', '[class]': 'computedClass()' },
})
class TimePickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiTimePickerPopup>` inside `uiTimePickerPositioner`: `popover`'s content around the times. */
@Directive({
  selector: '[uiTimePickerPopup]',
  hostDirectives: [
    {
      directive: DatePickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-popup', '[class]': 'computedClass()' },
})
class TimePickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, timePickerPopupClassName, this.userClass()),
  )
}

/** `<div uiTimePickerOption [option]="option">`: one time, labelled with its text unless it has content. */
@Component({
  selector: '[uiTimePickerOption]',
  hostDirectives: [
    { directive: TimePickerOptionPrimitive, inputs: ['option', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-picker-option', '[class]': 'computedClass()' },
  template: `<ng-content>{{ primitive.option()?.label }}</ng-content>`,
})
class TimePickerOption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly primitive = inject(TimePickerOptionPrimitive)

  protected readonly computedClass = computed(() => cn(timePickerOptionClassName, this.userClass()))
}

/** `<div uiTimePickerList>`: a listbox of the times, with an option per time unless it has content. */
@Component({
  selector: '[uiTimePickerList]',
  imports: [TimePickerOptions, TimePickerOption],
  hostDirectives: [
    {
      directive: TimePickerListPrimitive,
      inputs: ['step', 'hideUnavailable', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-list', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurTimePickerOptions let-options>
        @for (option of options; track option.key) {
          <div uiTimePickerOption [option]="option"></div>
        }
      </ng-template>
    </ng-content>
  `,
})
class TimePickerList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timePickerListClassName, this.userClass()))
}

/** `<div uiTimePickerColumns>`: the group of columns, one `uiTimePickerColumn` per segment. */
@Directive({
  selector: '[uiTimePickerColumns]',
  hostDirectives: [{ directive: TimePickerColumnsPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-picker-columns', '[class]': 'computedClass()' },
})
class TimePickerColumns {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(timePickerColumnsClassName, this.userClass()),
  )
}

/** `<div uiTimePickerColumn type="hour">`: a listbox of one segment's values, an option per value unless it has content. */
@Component({
  selector: '[uiTimePickerColumn]',
  imports: [TimePickerOptions, TimePickerOption],
  hostDirectives: [
    {
      directive: TimePickerColumnPrimitive,
      inputs: ['type', 'step', 'hideUnavailable', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-column', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <ng-template hamurTimePickerOptions let-options>
        @for (option of options; track option.key) {
          <div uiTimePickerOption [option]="option"></div>
        }
      </ng-template>
    </ng-content>
  `,
})
class TimePickerColumn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timePickerColumnClassName, this.userClass()))
}

/** `<div uiTimePickerColumnLabel type="hour">`: the visible heading of a column. */
@Directive({
  selector: '[uiTimePickerColumnLabel]',
  hostDirectives: [
    { directive: TimePickerColumnLabelPrimitive, inputs: ['type', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-picker-column-label', '[class]': 'computedClass()' },
})
class TimePickerColumnLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(timePickerColumnLabelClassName, this.userClass()),
  )
}

/** `<button uiTimePickerPreset [value]="...">`: a ghost small button, filled while it is the value. */
@Directive({
  selector: '[uiTimePickerPreset]',
  hostDirectives: [
    {
      directive: DatePickerPresetPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-preset', '[class]': 'computedClass()' },
})
class TimePickerPreset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      datePickerPresetClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiTimePickerClose>`: an outline small button that closes the popup. */
@Directive({
  selector: '[uiTimePickerClose]',
  hostDirectives: [
    {
      directive: DatePickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'time-picker-close', '[class]': 'computedClass()' },
})
class TimePickerClose {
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
  TimePicker,
  TimePickerClear,
  TimePickerClose,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerOption,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerPreset,
  TimePickerSegment,
  TimePickerTrigger,
}
