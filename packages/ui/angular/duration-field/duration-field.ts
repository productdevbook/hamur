import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  DateFieldClear as DateFieldClearPrimitive,
  DateFieldInput as DateFieldInputPrimitive,
  DateFieldSegment as DateFieldSegmentPrimitive,
  DurationFieldRoot as DurationFieldRootPrimitive,
} from '@hamur/ui-angular/duration-field'
import type { VariantProps } from 'class-variance-authority'
import {
  durationFieldClassName,
  durationFieldClearClassName,
  durationFieldInputClassName,
  durationFieldSegmentClassName,
} from '../../styles/duration-field.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>

@Directive({
  selector: '[uiDurationField]',
  hostDirectives: [
    {
      directive: DurationFieldRootPrimitive,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'locale',
        'largestUnit',
        'unitDisplay',
        'isFocusInside',
        'aria-labelledby',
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
        'granularity',
        'step',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'duration-field', '[class]': 'computedClass()' },
})
class DurationField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(durationFieldClassName, this.userClass()))
}

@Directive({
  selector: '[uiDurationFieldSegment]',
  hostDirectives: [
    { directive: DateFieldSegmentPrimitive, inputs: ['segment', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'duration-field-segment', '[class]': 'computedClass()' },
})
class DurationFieldSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(durationFieldSegmentClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiDurationFieldInput]',
  imports: [DurationFieldSegment],
  hostDirectives: [
    { directive: DateFieldInputPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'duration-field-input', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      @for (segment of primitive.segments(); track segment.index) {
        @if (segment.editable) {
          <input uiDurationFieldSegment [segment]="segment" />
        } @else {
          <span uiDurationFieldSegment [segment]="segment"></span>
        }
      }
    </ng-content>
  `,
})
class DurationFieldInput {
  protected readonly primitive = inject(DateFieldInputPrimitive)

  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(durationFieldInputClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiDurationFieldClear]',
  hostDirectives: [{ directive: DateFieldClearPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'duration-field-clear', '[class]': 'computedClass()' },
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
class DurationFieldClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      durationFieldClearClassName,
      this.userClass(),
    ),
  )
}

export { DurationField, DurationFieldClear, DurationFieldInput, DurationFieldSegment }
