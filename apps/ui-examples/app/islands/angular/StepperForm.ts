import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { Stepper } from '@hamur/ui-angular/stepper'

@Component({
  selector: 'stepper-form-example',
  imports: [Form, Field, Stepper],
  template: `
    <form
      hamurForm
      class="stack"
      (formSubmit)="created.set('Created an account for ' + $event.values['email'])"
    >
      <div hamurStepperRoot class="stepper" defaultValue="account">
        <ol hamurStepperList class="stepper-list" aria-label="Sign up">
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
        <div hamurStepperPanel value="account" class="stepper-panel">
          <div hamurFieldRoot name="email" class="field">
            <label hamurFieldLabel>Email</label>
            <input
              hamurFieldControl
              type="email"
              class="input"
              required
              placeholder="ada@example.com"
            />
            <div hamurFieldError class="error"></div>
          </div>
        </div>
        <div hamurStepperPanel value="profile" class="stepper-panel">
          <div hamurFieldRoot name="name" class="field">
            <label hamurFieldLabel>Name</label>
            <input hamurFieldControl class="input" required placeholder="Ada Lovelace" />
            <div hamurFieldError class="error"></div>
          </div>
        </div>
        <div hamurStepperPanel value="confirm" class="stepper-panel">
          <div class="stack">
            <p class="stepper-note">Check your details, then create the account.</p>
            <button class="button" type="submit">Create account</button>
          </div>
        </div>
        <div class="stepper-nav">
          <button hamurStepperPrevious class="button">Back</button>
          <span hamurStepperValue class="stepper-value"></span>
          <button hamurStepperNext class="button">Continue</button>
        </div>
      </div>
      @if (created()) {
        <p class="muted">{{ created() }}</p>
      }
    </form>
  `,
})
export default class Example {
  readonly steps = [
    { value: 'account', title: 'Account' },
    { value: 'profile', title: 'Profile' },
    { value: 'confirm', title: 'Confirm' },
  ]
  created = signal('')
}
