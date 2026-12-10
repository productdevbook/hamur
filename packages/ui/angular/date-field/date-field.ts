import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  DateFieldRoot as DateFieldRootPrimitive,
} from '@hamur/ui-angular/date-field'
import type { VariantProps } from 'class-variance-authority'
import {
  dateFieldClassName,
  dateFieldClearClassName,
  dateFieldInputClassName,
  dateFieldSegmentClassName,
} from '../../styles/date-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md), over
// `@hamur/ui-angular/date-field` with every input and output passed through.

/** `<div uiDateField>` around a `uiDateFieldInput` and a `uiDateFieldClear`. */
@Directive({
  selector: '[uiDateField]',
  hostDirectives: [
    {
      directive: DateFieldRootPrimitive,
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
        'isDateUnavailable',
        'step',
        'autoComplete',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'incompleteChange'],
    },
  ],
  host: { 'data-slot': 'date-field', '[class]': 'computedClass()' },
})
class DateField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dateFieldClassName, this.userClass()))
}

/** `<input uiDateFieldSegment [segment]="segment">` for an editable segment, a `span` for a literal. */
@Directive({
  selector: '[uiDateFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-field-segment', '[class]': 'computedClass()' },
})
class DateFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dateFieldSegmentClassName, this.userClass()))
}

/**
 * `<div uiDateFieldInput>`: left empty, it renders every segment, styled, in the locale's order;
 * its own content replaces them.
 */
@Component({
  selector: '[uiDateFieldInput]',
  imports: [DateFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'date-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiDateFieldSegment [segment]="segment" />
        } @else {
          <span uiDateFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class DateFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dateFieldInputClassName, this.userClass()))
}

/** `<button uiDateFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiDateFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'date-field-clear', '[class]': 'computedClass()' },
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
class DateFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      dateFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { DateField, DateFieldClear, DateFieldInput, DateFieldSegment }
