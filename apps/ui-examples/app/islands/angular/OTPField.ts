import { Component, signal } from '@angular/core'
import { OTPField } from '@hamur/ui-angular/otp-field'

@Component({
  selector: 'otp-field-example',
  imports: [OTPField],
  template: `
    <div class="stack">
      <label for="otp-code">Verification code</label>
      <div
        hamurOtpFieldRoot
        id="otp-code"
        class="otp"
        [length]="6"
        (valueChange)="changed($event.value)"
        (valueComplete)="entered.set($event.value)"
      >
        @for (index of slots; track index) {
          @if (index === 3) {
            <div hamurSeparator class="otp-separator"></div>
          }
          <input
            hamurOtpFieldInput
            class="input otp-input"
            [aria-label]="index === 0 ? undefined : 'Character ' + (index + 1) + ' of 6'"
          />
        }
      </div>
      <p class="muted">
        {{ entered() ? 'Code entered: ' + entered() : code().length + ' of 6 digits' }}
      </p>
    </div>
  `,
})
export default class Example {
  slots = [0, 1, 2, 3, 4, 5]
  code = signal('')
  entered = signal<string | null>(null)
  changed(value: string) {
    this.code.set(value)
    this.entered.set(null)
  }
}
