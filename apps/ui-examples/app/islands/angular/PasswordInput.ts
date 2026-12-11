import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { PasswordInput } from '@hamur/ui-angular/password-input'

@Component({
  selector: 'password-input-example',
  imports: [Field, PasswordInput],
  template: `
    <div hamurFieldRoot name="password" class="field">
      <label hamurFieldLabel>Password</label>
      <div hamurPasswordInputRoot class="password-input">
        <input hamurPasswordInputInput class="input password-input-input" />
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
      <p hamurFieldDescription class="muted">
        The eye shows the password as text, and hides it again.
      </p>
    </div>
  `,
})
export default class Example {}
