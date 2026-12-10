import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'
import { Field } from '@hamur/ui-angular/field'
import { PasswordInput } from '@hamur/ui-angular/password-input'

@Component({
  selector: 'password-input-controlled-example',
  imports: [Checkbox, Field, PasswordInput],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="wifi" class="field">
        <label hamurFieldLabel>Wi-Fi password</label>
        <div
          hamurPasswordInputRoot
          class="password-input"
          [visible]="visible()"
          (visibleChange)="visible.set($event.visible)"
        >
          <input
            hamurPasswordInputInput
            class="input password-input-input"
            defaultValue="correct horse battery staple"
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
      </div>
      <label class="row">
        <span
          hamurCheckboxRoot
          class="checkbox"
          [checked]="visible()"
          (checkedChange)="visible.set($event.checked)"
        >
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Show the password
      </label>
      <p class="muted">The password is {{ visible() ? 'shown' : 'hidden' }}</p>
    </div>
  `,
})
export default class Example {
  visible = signal(false)
}
