import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  YearFieldRoot as YearFieldRootPrimitive,
} from '@hamur/ui-angular/year-field'
import type { VariantProps } from 'class-variance-authority'
import {
  yearFieldClassName,
  yearFieldClearClassName,
  yearFieldInputClassName,
  yearFieldSegmentClassName,
} from '../../styles/year-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/year-field` with every input and output passed through.

/** `<div uiYearField>` around a `uiYearFieldInput` and a `uiYearFieldClear`. */
@Directive({
  selector: '[uiYearField]',
  hostDirectives: [
    {
      directive: YearFieldRootPrimitive,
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
        'isYearUnavailable',
        'autoComplete',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'incompleteChange'],
    },
  ],
  host: { 'data-slot': 'year-field', '[class]': 'computedClass()' },
})
class YearField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearFieldClassName, this.userClass()))
}

/** `<input uiYearFieldSegment [segment]="segment">` for an editable segment, a `span` for a literal. */
@Directive({
  selector: '[uiYearFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-field-segment', '[class]': 'computedClass()' },
})
class YearFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearFieldSegmentClassName, this.userClass()))
}

/**
 * `<div uiYearFieldInput>`: left empty, it renders every segment, styled, in the locale's order;
 * its own content replaces them.
 */
@Component({
  selector: '[uiYearFieldInput]',
  imports: [YearFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'year-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiYearFieldSegment [segment]="segment" />
        } @else {
          <span uiYearFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class YearFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(yearFieldInputClassName, this.userClass()))
}

/** `<button uiYearFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiYearFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'year-field-clear', '[class]': 'computedClass()' },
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
class YearFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      yearFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { YearField, YearFieldClear, YearFieldInput, YearFieldSegment }
