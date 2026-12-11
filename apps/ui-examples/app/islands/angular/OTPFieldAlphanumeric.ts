import { Component } from '@angular/core'
import { OTPField } from '@hamur/ui-angular/otp-field'

const CODE_LENGTH = 6

@Component({
  selector: 'otp-field-alphanumeric-example',
  imports: [OTPField],
  template: `
    <div class="field">
      <label for="otp-alphanumeric">Recovery code</label>
      <div
        hamurOtpFieldRoot
        id="otp-alphanumeric"
        class="otp"
        [length]="length"
        validationType="alphanumeric"
        aria-describedby="otp-alphanumeric-description"
      >
        @for (index of slots; track index) {
          <input
            hamurOtpFieldInput
            class="input otp-input"
            [aria-label]="index === 0 ? undefined : 'Character ' + (index + 1) + ' of ' + length"
          />
        }
      </div>
      <p id="otp-alphanumeric-description" class="muted">
        Accept letters and numbers for backup codes such as <code class="code">A7C9XZ</code>.
      </p>
    </div>
  `,
})
export default class Example {
  length = CODE_LENGTH
  slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
}
