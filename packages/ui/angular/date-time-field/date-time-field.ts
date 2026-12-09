import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  DateTimeFieldRoot as DateTimeFieldRootPrimitive,
} from '@hamur/ui-angular/date-time-field'
import type { VariantProps } from 'class-variance-authority'
import {
  dateTimeFieldClassName,
  dateTimeFieldClearClassName,
  dateTimeFieldInputClassName,
  dateTimeFieldSegmentClassName,
} from '../../styles/date-time-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md), over
// `@hamur/ui-angular/date-time-field` with every input and output passed through.

/** `<div uiDateField>` around a `uiDateFieldInput` and a `uiDateFieldClear`. */
@Directive({
  selector: '[uiDateTimeField]',
  hostDirectives: [
    {
      directive: DateTimeFieldRootPrimitive,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'locale',
        'forceLeadingZeros',
        'placeholderValue',
        'today',
        'timeZone',
        'autoAdvance',
        'segmentRole',
        'labels',
        'disabled',
        'readOnly',
        'required',
        'invalid',
        'name',
        'form',
        'inputRef',
        'min',
        'max',
        'hourCycle',
        'granularity',
        'step',
        'isDateUnavailable',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'incompleteChange'],
    },
  ],
  host: { 'data-slot': 'date-time-field', '[class]': 'computedClass()' },
})
class DateTimeField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dateTimeFieldClassName, this.userClass()))
}

/** `<input uiDateTimeFieldSegment [segment]="segment">` for an editable segment, a `span` for a literal. */
@Directive({
  selector: '[uiDateTimeFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-time-field-segment', '[class]': 'computedClass()' },
})
class DateTimeFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(dateTimeFieldSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiDateTimeFieldInput>`: left empty, it renders every segment, styled, in the locale's order;
 * its own content replaces them.
 */
@Component({
  selector: '[uiDateTimeFieldInput]',
  imports: [DateTimeFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-time-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiDateTimeFieldSegment [segment]="segment" />
        } @else {
          <span uiDateTimeFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class DateTimeFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(dateTimeFieldInputClassName, this.userClass()),
  )
}

/** `<button uiDateTimeFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiDateTimeFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-time-field-clear', '[class]': 'computedClass()' },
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
class DateTimeFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      dateTimeFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { DateTimeField, DateTimeFieldClear, DateTimeFieldInput, DateTimeFieldSegment }
