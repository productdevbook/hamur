import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { OTPField } from '@hamur/ui-angular/otp-field'

const CODE_LENGTH = 6

@Component({
  selector: 'otp-field-custom-sanitize-example',
  imports: [OTPField],
  template: `
    <div class="field">
      <label for="otp-sanitize">Recovery code</label>
      <div
        hamurOtpFieldRoot
        id="otp-sanitize"
        class="otp"
        [length]="length"
        validationType="alphanumeric"
        [normalizeValue]="normalizeRecoveryCode"
        aria-describedby="otp-sanitize-description"
        (valueChange)="handleValueChange()"
        (valueInvalid)="handleValueInvalid($event.value)"
      >
        @for (index of slots; track index) {
          <input
            hamurOtpFieldInput
            class="input otp-input"
            [class.otp-invalid-a]="
              activeInvalidIndex() === index && invalidClass() === 'otp-invalid-a'
            "
            [class.otp-invalid-b]="
              activeInvalidIndex() === index && invalidClass() === 'otp-invalid-b'
            "
            [aria-label]="index === 0 ? undefined : 'Character ' + (index + 1) + ' of ' + length"
            (focus)="focusedIndex.set(index)"
          />
        }
      </div>
      <p id="otp-sanitize-description" class="muted">
        Letters and digits only. Letters are converted to uppercase.
      </p>
      <span aria-live="polite" class="sr-only">{{ statusMessage() }}</span>
    </div>
  `,
})
export default class Example {
  length = CODE_LENGTH
  slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
  normalizeRecoveryCode = (value: string) => value.toUpperCase()

  // A shake on the focused slot and a polite message when a character is rejected.
  focusedIndex = signal(0)
  invalidPulse = signal(0)
  statusMessage = signal('')
  activeInvalidIndex = computed(() => (this.invalidPulse() > 0 ? this.focusedIndex() : -1))
  invalidClass = computed(() => {
    const pulse = this.invalidPulse()
    return pulse === 0 ? '' : pulse % 2 === 0 ? 'otp-invalid-b' : 'otp-invalid-a'
  })
  private timeout: ReturnType<typeof setTimeout> | null = null
  private skipClear = false

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.timeout != null) clearTimeout(this.timeout)
    })
  }

  handleValueChange() {
    if (this.skipClear) {
      this.skipClear = false
      return
    }
    if (this.timeout != null) clearTimeout(this.timeout)
    this.timeout = null
    this.invalidPulse.set(0)
    this.statusMessage.set('')
  }

  handleValueInvalid(value: string) {
    this.skipClear = true
    this.invalidPulse.update((current) => current + 1)
    this.statusMessage.set(`Unsupported characters were ignored from ${value}.`)
    if (this.timeout != null) clearTimeout(this.timeout)
    this.timeout = setTimeout(() => {
      this.timeout = null
      this.invalidPulse.set(0)
    }, 400)
  }
}
