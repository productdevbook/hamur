import { Component, Directive, computed, input } from '@angular/core'
import {
  NumberFieldDecrement as NumberFieldDecrementPrimitive,
  NumberFieldGroup as NumberFieldGroupPrimitive,
  NumberFieldIncrement as NumberFieldIncrementPrimitive,
  NumberFieldInput as NumberFieldInputPrimitive,
  NumberFieldRoot as NumberFieldRootPrimitive,
  NumberFieldScrubArea as NumberFieldScrubAreaPrimitive,
  NumberFieldScrubAreaCursor as NumberFieldScrubAreaCursorPrimitive,
} from '@hamur/ui-angular/number-field'
import {
  numberFieldButtonClassName,
  numberFieldClassName,
  numberFieldDecrementClassName,
  numberFieldGroupClassName,
  numberFieldIncrementClassName,
  numberFieldInputClassName,
  numberFieldScrubAreaClassName,
  numberFieldScrubAreaCursorClassName,
} from '../../styles/number-field.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiNumberField [defaultValue]="5">`: the Base UI number field. */
@Directive({
  selector: '[uiNumberField]',
  hostDirectives: [
    {
      directive: NumberFieldRootPrimitive,
      inputs: [
        'id',
        'min',
        'max',
        'smallStep',
        'step',
        'largeStep',
        'required',
        'disabled',
        'readOnly',
        'form',
        'name',
        'value',
        'defaultValue',
        'allowWheelScrub',
        'snapOnStep',
        'allowOutOfRange',
        'format',
        'locale',
        'inputRef',
        'className',
        'styleFn',
        'valueCommittedAction',
        'onActionError',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'number-field', '[class]': 'computedClass()' },
})
class NumberField {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(numberFieldClassName, this.userClass()))
}

/** `<span uiNumberFieldScrubArea>`. */
@Directive({
  selector: '[uiNumberFieldScrubArea]',
  hostDirectives: [
    {
      directive: NumberFieldScrubAreaPrimitive,
      inputs: ['direction', 'pixelSensitivity', 'teleportDistance', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'number-field-scrub-area', '[class]': 'computedClass()' },
})
class NumberFieldScrubArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(numberFieldScrubAreaClassName, this.userClass()),
  )
}

/** `<span uiNumberFieldScrubAreaCursor>`. */
@Directive({
  selector: '[uiNumberFieldScrubAreaCursor]',
  hostDirectives: [
    { directive: NumberFieldScrubAreaCursorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'number-field-scrub-area-cursor', '[class]': 'computedClass()' },
})
class NumberFieldScrubAreaCursor {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(numberFieldScrubAreaCursorClassName, this.userClass()),
  )
}

/** `<div uiNumberFieldGroup>`. */
@Directive({
  selector: '[uiNumberFieldGroup]',
  hostDirectives: [{ directive: NumberFieldGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'number-field-group', '[class]': 'computedClass()' },
})
class NumberFieldGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(numberFieldGroupClassName, this.userClass()))
}

/** `<input uiNumberFieldInput aria-label="Amount">`. */
@Directive({
  selector: '[uiNumberFieldInput]',
  hostDirectives: [{ directive: NumberFieldInputPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'number-field-input', '[class]': 'computedClass()' },
})
class NumberFieldInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(numberFieldInputClassName, this.userClass()))
}

/** `<button uiNumberFieldDecrement>`: lucide's minus unless it has content of its own. */
@Component({
  selector: '[uiNumberFieldDecrement]',
  hostDirectives: [
    {
      directive: NumberFieldDecrementPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'number-field-decrement', '[class]': 'computedClass()' },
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
        <path d="M5 12h14" />
      </svg>
    </ng-content>
  `,
})
class NumberFieldDecrement {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(numberFieldButtonClassName, numberFieldDecrementClassName, this.userClass()),
  )
}

/** `<button uiNumberFieldIncrement>`: lucide's plus unless it has content of its own. */
@Component({
  selector: '[uiNumberFieldIncrement]',
  hostDirectives: [
    {
      directive: NumberFieldIncrementPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'number-field-increment', '[class]': 'computedClass()' },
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
        <path d="M5 12h14" />
        <path d="M12 5v14" />
      </svg>
    </ng-content>
  `,
})
class NumberFieldIncrement {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(numberFieldButtonClassName, numberFieldIncrementClassName, this.userClass()),
  )
}

export {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
}
