import { Component } from '@angular/core'
import { OTPField } from '@hamur/ui-angular/otp-field'

@Component({
  selector: 'otp-field-grouped-example',
  imports: [OTPField],
  template: `
    <div class="field">
      <label for="otp-grouped">Verification code</label>
      <div hamurOtpFieldRoot id="otp-grouped" class="otp" [length]="6">
        <div class="otp-group">
          @for (index of [0, 1, 2]; track index) {
            <input
              hamurOtpFieldInput
              class="input otp-input"
              [aria-label]="index === 0 ? undefined : 'Character ' + (index + 1) + ' of 6'"
            />
          }
        </div>
        <div hamurSeparator class="otp-separator"></div>
        <div class="otp-group">
          @for (index of [3, 4, 5]; track index) {
            <input
              hamurOtpFieldInput
              class="input otp-input"
              [aria-label]="'Character ' + (index + 1) + ' of 6'"
            />
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
