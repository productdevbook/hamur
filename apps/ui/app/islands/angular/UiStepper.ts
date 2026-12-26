import { Component } from '@angular/core'
import {
  Stepper,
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
} from '@hamur/ui/angular/stepper/stepper'

// shadcn has no Stepper; the steps are laid out with its Button for Back and Continue.
@Component({
  selector: 'ui-stepper-demo',
  imports: [
    Stepper,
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
  ],
  template: `
    <div uiStepper defaultValue="shipping" class="w-md max-w-full">
      <ol uiStepperList aria-label="Checkout">
        @for (step of steps; track step.value; let last = $last) {
          <li uiStepperItem [value]="step.value">
            <button uiStepperTrigger>
              <span uiStepperIndicator></span>
              <span uiStepperTitle>{{ step.title }}</span>
            </button>
            @if (!last) {
              <div uiStepperSeparator class="max-sm:hidden"></div>
            }
          </li>
        }
      </ol>
      @for (step of steps; track step.value) {
        <div uiStepperPanel [value]="step.value">{{ step.body }}</div>
      }
      <div class="flex items-center justify-between gap-2">
        <button uiStepperPrevious>Back</button>
        <span uiStepperValue></span>
        <button uiStepperNext>Continue</button>
      </div>
    </div>
  `,
})
export default class Example {
  readonly steps = [
    { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
    { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
    { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
  ]
}
