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
    <div uiInputOTP [length]="6" aria-label="One-time code">
      <div uiInputOTPGroup>
        <input uiInputOTPSlot />
        <input uiInputOTPSlot />
        <input uiInputOTPSlot />
      </div>
      <div uiInputOTPSeparator></div>
      <div uiInputOTPGroup>
        <input uiInputOTPSlot />
        <input uiInputOTPSlot />
        <input uiInputOTPSlot />
      </div>
    </div>
  `,
})
export default class Example {}
