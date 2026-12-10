import { Component } from '@angular/core'
import { Stepper } from '@hamur/ui-angular/stepper'

@Component({
  selector: 'stepper-example',
  imports: [Stepper],
  template: `
    <div hamurStepperRoot class="stepper" defaultValue="address">
      <ol hamurStepperList class="stepper-list" aria-label="Checkout">
        @for (step of steps; track step.value; let last = $last) {
          <li hamurStepperItem [value]="step.value" class="stepper-item">
            <button hamurStepperTrigger class="stepper-trigger">
              <span hamurStepperIndicator class="stepper-indicator"></span>
              <span hamurStepperTitle class="stepper-title">{{ step.title }}</span>
            </button>
            @if (!last) {
              <div hamurStepperSeparator class="stepper-separator"></div>
            }
          </li>
        }
      </ol>
      @for (step of steps; track step.value) {
        <div hamurStepperPanel [value]="step.value" class="stepper-panel">{{ step.body }}</div>
      }
      <div class="stepper-nav">
        <button hamurStepperPrevious class="button">Back</button>
        <span hamurStepperValue class="stepper-value"></span>
        <button hamurStepperNext class="button">Continue</button>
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
