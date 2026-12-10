import { Component } from '@angular/core'
import { Stepper } from '@hamur/ui-angular/stepper'

@Component({
  selector: 'stepper-vertical-example',
  imports: [Stepper],
  template: `
    <div hamurStepperRoot class="stepper" orientation="vertical" defaultValue="repository">
      <ol hamurStepperList class="stepper-list" aria-label="New repository">
        @for (step of steps; track step.value; let first = $first, last = $last) {
          <li
            hamurStepperItem
            [value]="step.value"
            [optional]="!!step.optional"
            class="stepper-item"
          >
            <button hamurStepperTrigger class="stepper-trigger">
              <span hamurStepperIndicator class="stepper-indicator"></span>
              <span class="stepper-text">
                <span hamurStepperTitle class="stepper-title">{{ step.title }}</span>
                <span hamurStepperDescription class="stepper-description">
                  {{ step.description }}
                </span>
              </span>
            </button>
            @if (!last) {
              <div hamurStepperSeparator class="stepper-separator"></div>
            }
            <div hamurStepperPanel [value]="step.value" class="stepper-panel">
              <p class="stepper-note">{{ step.body }}</p>
              <div class="stepper-nav">
                @if (!first) {
                  <button hamurStepperPrevious class="button">Back</button>
                }
                @if (!last) {
                  <button hamurStepperNext class="button">Continue</button>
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
  readonly steps: {
    value: string
    title: string
    description: string
    body: string
    optional?: boolean
  }[] = [
    {
      value: 'repository',
      title: 'Create a repository',
      description: 'Name it and choose who can see it',
      body: 'A public repository named analytical-engine.',
    },
    {
      value: 'readme',
      title: 'Add a README',
      description: 'Say what the project does',
      body: 'A README with a title and one paragraph.',
    },
    {
      value: 'collaborators',
      title: 'Invite collaborators',
      description: 'You can do this later',
      body: 'No one invited yet.',
      optional: true,
    },
  ]
}
