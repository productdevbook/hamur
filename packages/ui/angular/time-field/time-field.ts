import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  TimeFieldRoot as TimeFieldRootPrimitive,
} from '@hamur/ui-angular/time-field'
import type { VariantProps } from 'class-variance-authority'
import {
  timeFieldClassName,
  timeFieldClearClassName,
  timeFieldInputClassName,
  timeFieldSegmentClassName,
} from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md), over
// `@hamur/ui-angular/time-field` with every input and output passed through.

/** `<div uiDateField>` around a `uiDateFieldInput` and a `uiDateFieldClear`. */
@Directive({
  selector: '[uiTimeField]',
  hostDirectives: [
    {
      directive: TimeFieldRootPrimitive,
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
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'incompleteChange'],
    },
  ],
  host: { 'data-slot': 'time-field', '[class]': 'computedClass()' },
})
class TimeField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timeFieldClassName, this.userClass()))
}

/** `<input uiTimeFieldSegment [segment]="segment">` for an editable segment, a `span` for a literal. */
@Directive({
  selector: '[uiTimeFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-field-segment', '[class]': 'computedClass()' },
})
class TimeFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timeFieldSegmentClassName, this.userClass()))
}

/**
 * `<div uiTimeFieldInput>`: left empty, it renders every segment, styled, in the locale's order;
 * its own content replaces them.
 */
@Component({
  selector: '[uiTimeFieldInput]',
  imports: [TimeFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'time-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiTimeFieldSegment [segment]="segment" />
        } @else {
          <span uiTimeFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class TimeFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timeFieldInputClassName, this.userClass()))
}

/** `<button uiTimeFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiTimeFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'time-field-clear', '[class]': 'computedClass()' },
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
class TimeFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      timeFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { TimeField, TimeFieldClear, TimeFieldInput, TimeFieldSegment }
