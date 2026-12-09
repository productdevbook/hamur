import { Component, Directive, computed, input } from '@angular/core'
import {
  StepperDescription as StepperDescriptionPrimitive,
  StepperIndicator as StepperIndicatorPrimitive,
  StepperItem as StepperItemPrimitive,
  StepperList as StepperListPrimitive,
  StepperNext as StepperNextPrimitive,
  StepperPanel as StepperPanelPrimitive,
  StepperPrevious as StepperPreviousPrimitive,
  StepperRoot as StepperRootPrimitive,
  StepperSeparator as StepperSeparatorPrimitive,
  StepperTitle as StepperTitlePrimitive,
  StepperTrigger as StepperTriggerPrimitive,
  StepperValue as StepperValuePrimitive,
} from '@hamur/ui-angular/stepper'
import type { VariantProps } from 'class-variance-authority'
import {
  stepperClassName,
  stepperDescriptionClassName,
  stepperIndicatorCheckClassName,
  stepperIndicatorClassName,
  stepperIndicatorErrorClassName,
  stepperIndicatorNumberClassName,
  stepperItemClassName,
  stepperListClassName,
  stepperNavigationClassName,
  stepperPanelClassName,
  stepperSeparatorClassName,
  stepperTitleClassName,
  stepperTriggerClassName,
  stepperValueClassName,
} from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/stepper.md, decision 42), over
// `@hamur/ui-angular/stepper` with every input and output passed through. Previous and Next
// take the `buttonVariants` the button item exports.

/** `<div uiStepper defaultValue="address" (valueChange)="…">` around the list and the panels. */
@Directive({
  selector: '[uiStepper]',
  hostDirectives: [
    {
      directive: StepperRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'pattern',
        'linear',
        'orientation',
        'loopFocus',
        'disabled',
        'getStepHref',
        'actionsRef',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'stepper', '[class]': 'computedClass()' },
})
class Stepper {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperClassName, this.userClass()))
}

/** `<ol uiStepperList aria-label="Checkout">` around the `uiStepperItem`s. */
@Directive({
  selector: '[uiStepperList]',
  hostDirectives: [{ directive: StepperListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'stepper-list', '[class]': 'computedClass()' },
})
class StepperList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperListClassName, this.userClass()))
}

/** `<li uiStepperItem value="address">` around the step's trigger and separator. */
@Directive({
  selector: '[uiStepperItem]',
  hostDirectives: [
    {
      directive: StepperItemPrimitive,
      inputs: [
        'value',
        'disabled',
        'optional',
        'completed',
        'invalid',
        'label',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'stepper-item', '[class]': 'computedClass()' },
})
class StepperItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperItemClassName, this.userClass()))
}

/** `<button uiStepperTrigger>` around the indicator, the title and the description. */
@Directive({
  selector: '[uiStepperTrigger]',
  hostDirectives: [
    {
      directive: StepperTriggerPrimitive,
      inputs: ['id', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stepper-trigger', '[class]': 'computedClass()' },
})
class StepperTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperTriggerClassName, this.userClass()))
}

/**
 * `<span uiStepperIndicator>`: the step's number, lucide's Check once completed and its X while
 * invalid, unless it has content.
 */
@Component({
  selector: '[uiStepperIndicator]',
  hostDirectives: [{ directive: StepperIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'stepper-indicator', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <span [attr.class]="numberClassName"></span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="checkClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="errorClassName"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class StepperIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly numberClassName = stepperIndicatorNumberClassName
  protected readonly checkClassName = stepperIndicatorCheckClassName
  protected readonly errorClassName = stepperIndicatorErrorClassName
  protected readonly computedClass = computed(() => cn(stepperIndicatorClassName, this.userClass()))
}

@Directive({
  selector: '[uiStepperTitle]',
  hostDirectives: [{ directive: StepperTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'stepper-title', '[class]': 'computedClass()' },
})
class StepperTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiStepperDescription]',
  hostDirectives: [
    { directive: StepperDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stepper-description', '[class]': 'computedClass()' },
})
class StepperDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(stepperDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiStepperSeparator]',
  hostDirectives: [{ directive: StepperSeparatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'stepper-separator', '[class]': 'computedClass()' },
})
class StepperSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperSeparatorClassName, this.userClass()))
}

/** `<div uiStepperPanel value="address">`, in its Item or after the list. */
@Directive({
  selector: '[uiStepperPanel]',
  hostDirectives: [
    {
      directive: StepperPanelPrimitive,
      inputs: ['value', 'keepMounted', 'initialFocus', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stepper-panel', '[class]': 'computedClass()' },
})
class StepperPanel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperPanelClassName, this.userClass()))
}

/** `<button uiStepperPrevious>Back</button>`, the button item's outline variant. */
@Directive({
  selector: '[uiStepperPrevious]',
  hostDirectives: [
    {
      directive: StepperPreviousPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stepper-previous', '[class]': 'computedClass()' },
})
class StepperPrevious {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      stepperNavigationClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiStepperNext>Continue</button>`, the button item's default variant. */
@Directive({
  selector: '[uiStepperNext]',
  hostDirectives: [
    {
      directive: StepperNextPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stepper-next', '[class]': 'computedClass()' },
})
class StepperNext {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      stepperNavigationClassName,
      this.userClass(),
    ),
  )
}

/** `<span uiStepperValue>`: "Step 2 of 4". */
@Directive({
  selector: '[uiStepperValue]',
  hostDirectives: [
    { directive: StepperValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stepper-value', '[class]': 'computedClass()' },
})
class StepperValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(stepperValueClassName, this.userClass()))
}

export {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
}
