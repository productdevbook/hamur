import { Component, computed, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { MeterIndicator, MeterLabel, MeterRoot, MeterTrack } from '@hamur/ui-angular/meter'
import { PasswordInput } from '@hamur/ui-angular/password-input'

@Component({
  selector: 'password-input-new-password-example',
  imports: [Form, Field, MeterRoot, MeterLabel, MeterTrack, MeterIndicator, PasswordInput],
  template: `
    <form
      hamurForm
      class="stack"
      (formSubmit)="created.set('Created an account for ' + $event.values['email'])"
    >
      <div hamurFieldRoot name="email" class="field">
        <label hamurFieldLabel>Email</label>
        <input
          hamurFieldControl
          type="email"
          class="input"
          autocomplete="email"
          required
          placeholder="ada@example.com"
        />
        <div hamurFieldError class="error"></div>
      </div>
      <div hamurFieldRoot name="password" class="field">
        <label hamurFieldLabel>Password</label>
        <div hamurPasswordInputRoot class="password-input">
          <input
            hamurPasswordInputInput
            class="input password-input-input"
            autocomplete="new-password"
            required
            minlength="8"
            (valueChange)="setPassword($event.value)"
          />
          <button hamurPasswordInputToggle class="password-input-toggle">
            <span hamurPasswordInputIndicator class="password-input-indicator">
              @for (off of [false, true]; track off) {
                <svg
                  class="password-input-icon"
                  [class.password-input-eye]="!off"
                  [class.password-input-eye-off]="off"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                >
                  <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
                  <circle cx="8" cy="8" r="2" />
                  @if (off) {
                    <path d="m2.5 2.5 11 11" />
                  }
                </svg>
              }
            </span>
          </button>
        </div>
        <div
          hamurMeterRoot
          class="range password-input-meter"
          [value]="strength()"
          [max]="4"
          [getAriaValueText]="strengthText"
        >
          <span hamurMeterLabel class="muted">Strength</span>
          <div hamurMeterTrack class="range-track">
            <div hamurMeterIndicator class="range-fill"></div>
          </div>
        </div>
        <p hamurFieldDescription class="muted">
          {{ strengths[strength()] }}. Use at least 8 characters; a longer one is stronger.
        </p>
        <div hamurFieldError class="error" match="valueMissing">Choose a password.</div>
        <div hamurFieldError class="error" match="tooShort">Use at least 8 characters.</div>
      </div>
      <button class="button" type="submit">Create account</button>
      @if (created()) {
        <p class="muted">{{ created() }}</p>
      }
    </form>
  `,
})
export default class Example {
  readonly strengths = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
  password = signal('')
  created = signal('')
  strength = computed(
    () => [8, 12, 16, 20].filter((length) => this.password().length >= length).length,
  )
  strengthText = (_: string, value: number) => this.strengths[value]

  setPassword(next: string | number | readonly string[]) {
    this.password.set(String(next))
  }
}
