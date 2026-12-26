import { Component } from '@angular/core'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@hamur/ui/angular/input-otp/input-otp'

@Component({
  selector: 'ui-input-otp-demo',
  imports: [InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot],
  template: `
    <div uiInputOTP [length]="6" id="otp-first" aria-label="One-time code">
      <div uiInputOTPGroup>
        <label for="otp-first" class="sr-only">Digit 1 of 6</label>
        <input uiInputOTPSlot />
        <input uiInputOTPSlot aria-label="Digit 2 of 6" />
        <input uiInputOTPSlot aria-label="Digit 3 of 6" />
      </div>
      <div uiInputOTPSeparator></div>
      <div uiInputOTPGroup>
        <input uiInputOTPSlot aria-label="Digit 4 of 6" />
        <input uiInputOTPSlot aria-label="Digit 5 of 6" />
        <input uiInputOTPSlot aria-label="Digit 6 of 6" />
      </div>
    </div>
  `,
})
export default class Example {}
