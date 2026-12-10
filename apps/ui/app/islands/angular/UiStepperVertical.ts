import { Component } from '@angular/core'
import {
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
} from '@hamur/ui/angular/stepper/stepper'

// shadcn has no Stepper; each panel sits in its step, under the title.
@Component({
  selector: 'ui-stepper-vertical-demo',
  imports: [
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
  ],
  template: `
    <div uiStepper orientation="vertical" defaultValue="shipping" class="w-sm max-w-full">
      <ol uiStepperList aria-label="Checkout">
        @for (step of steps; track step.value; let first = $first, last = $last) {
          <li uiStepperItem [value]="step.value">
            <button uiStepperTrigger>
              <span uiStepperIndicator></span>
              <span class="flex flex-col items-start gap-0.5">
                <span uiStepperTitle>{{ step.title }}</span>
                <span uiStepperDescription>{{ step.description }}</span>
              </span>
            </button>
            @if (!last) {
              <div uiStepperSeparator></div>
            }
            <div uiStepperPanel [value]="step.value">
              <p>{{ step.body }}</p>
              <div class="mt-3 flex gap-2">
                @if (!first) {
                  <button uiStepperPrevious size="sm">Back</button>
                }
                @if (!last) {
                  <button uiStepperNext size="sm">Continue</button>
                }
              </div>
            </div>
          </li>
        }
      </ol>
    </div>
  `,
})
export default class Example {
  readonly steps = [
    {
      value: 'address',
      title: 'Address',
      description: 'Where to ship',
      body: 'Ship to 12 Analytical Row, London.',
    },
    {
      value: 'shipping',
      title: 'Shipping',
      description: 'How fast',
      body: 'Standard delivery, three to five days.',
    },
    {
      value: 'payment',
      title: 'Payment',
      description: 'How to pay',
      body: 'Pay with the card ending in 4242.',
    },
  ]
}
