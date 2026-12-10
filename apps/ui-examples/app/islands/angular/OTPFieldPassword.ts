import { Component } from '@angular/core'
import { OTPField } from '@hamur/ui-angular/otp-field'

const CODE_LENGTH = 6

@Component({
  selector: 'otp-field-password-example',
  imports: [OTPField],
  template: `
    <div class="field">
      <label for="otp-password">Access code</label>
      <div
        hamurOtpFieldRoot
        id="otp-password"
        class="otp"
        [length]="length"
        mask
        aria-describedby="otp-password-description"
      >
        @for (index of slots; track index) {
          <input
            hamurOtpFieldInput
            class="input otp-input"
            [aria-label]="index === 0 ? undefined : 'Character ' + (index + 1) + ' of ' + length"
          />
        }
      </div>
      <p id="otp-password-description" class="muted">
        Use <code class="code">mask</code> to obscure the code on shared screens.
      </p>
    </div>
  `,
})
export default class Example {
  length = CODE_LENGTH
  slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
}
