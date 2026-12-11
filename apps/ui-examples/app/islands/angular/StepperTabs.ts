import { Component, signal } from '@angular/core'
import { Stepper } from '@hamur/ui-angular/stepper'

@Component({
  selector: 'stepper-tabs-example',
  imports: [Stepper],
  template: `
    <div class="stack">
      <div
        hamurStepperRoot
        class="stepper"
        pattern="tabs"
        [linear]="false"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <ol hamurStepperList class="stepper-list" aria-label="New project">
          @for (step of steps; track step.value; let last = $last) {
            <li
              hamurStepperItem
              [value]="step.value"
              [optional]="!!step.optional"
              class="stepper-item"
            >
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
          <button hamurStepperNext class="button">Continue</button>
        </div>
      </div>
      <p class="muted">Current step: {{ value() }}</p>
    </div>
  `,
})
export default class Example {
  readonly steps: { value: string; title: string; body: string; optional?: boolean }[] = [
    { value: 'details', title: 'Details', body: 'Name the project and pick its region.' },
    { value: 'team', title: 'Team', body: 'Invite the people who will work on it.' },
    { value: 'billing', title: 'Billing', body: 'Add a card now or later.', optional: true },
    { value: 'review', title: 'Review', body: 'Check the settings and create the project.' },
  ]
  value = signal('details')
}
