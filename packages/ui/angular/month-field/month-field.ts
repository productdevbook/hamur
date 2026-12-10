import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  MonthFieldRoot as MonthFieldRootPrimitive,
} from '@hamur/ui-angular/month-field'
import type { VariantProps } from 'class-variance-authority'
import {
  monthFieldClassName,
  monthFieldClearClassName,
  monthFieldInputClassName,
  monthFieldSegmentClassName,
} from '../../styles/month-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md), over
// `@hamur/ui-angular/month-field` with every input and output passed through.

/** `<div uiMonthField>` around a `uiMonthFieldInput` and a `uiMonthFieldClear`. */
@Directive({
  selector: '[uiMonthField]',
  hostDirectives: [
    {
      directive: MonthFieldRootPrimitive,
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
        'isMonthUnavailable',
        'autoComplete',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'incompleteChange'],
    },
  ],
  host: { 'data-slot': 'month-field', '[class]': 'computedClass()' },
})
class MonthField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(monthFieldClassName, this.userClass()))
}

/** `<input uiMonthFieldSegment [segment]="segment">` for an editable segment, a `span` for a literal. */
@Directive({
  selector: '[uiMonthFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-field-segment', '[class]': 'computedClass()' },
})
class MonthFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(monthFieldSegmentClassName, this.userClass()),
  )
}

/**
 * `<div uiMonthFieldInput>`: left empty, it renders every segment, styled, in the locale's order;
 * its own content replaces them.
 */
@Component({
  selector: '[uiMonthFieldInput]',
  imports: [MonthFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'month-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiMonthFieldSegment [segment]="segment" />
        } @else {
          <span uiMonthFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class MonthFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(monthFieldInputClassName, this.userClass()))
}

/** `<button uiMonthFieldClear>`: a ghost icon button with lucide's X unless it has content. */
@Component({
  selector: '[uiMonthFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'month-field-clear', '[class]': 'computedClass()' },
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
class MonthFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      monthFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { MonthField, MonthFieldClear, MonthFieldInput, MonthFieldSegment }
