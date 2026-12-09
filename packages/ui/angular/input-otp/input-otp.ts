import { Component, Directive, computed, input } from '@angular/core'
import {
  OTPFieldInput as InputOTPSlotPrimitive,
  OTPFieldRoot as InputOTPPrimitive,
  Separator as InputOTPSeparatorPrimitive,
} from '@hamur/ui-angular/otp-field'
import {
  inputOtpClassName,
  inputOtpGroupClassName,
  inputOtpSeparatorClassName,
  inputOtpSlotClassName,
} from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// shadcn's names over Base UI's OTP Field: `InputOTP` is the root (`length`, not input-otp's
// `maxLength`; `class` styles the container, so there is no `containerClassName`), and each
// `InputOTPSlot` is an OTP Field input that takes its index from its order, so it has no `index`.

/** `<div uiInputOTP [length]="6">`: the Base UI root. */
@Directive({
  selector: '[uiInputOTP]',
  hostDirectives: [
    {
      directive: InputOTPPrimitive,
      inputs: [
        'aria-labelledby',
        'id',
        'autoComplete',
        'defaultValue',
        'value',
        'form',
        'length',
        'autoSubmit',
        'mask',
        'inputMode',
        'validationType',
        'normalizeValue',
        'disabled',
        'readOnly',
        'required',
        'name',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueComplete', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'input-otp', spellcheck: 'false', '[class]': 'computedClass()' },
})
class InputOTP {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inputOtpClassName, this.userClass()))
}

@Directive({
  selector: '[uiInputOTPGroup]',
  host: { 'data-slot': 'input-otp-group', '[class]': 'computedClass()' },
})
class InputOTPGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inputOtpGroupClassName, this.userClass()))
}

/** `<input uiInputOTPSlot />`: one Base UI input, which takes its index from its order. */
@Directive({
  selector: '[uiInputOTPSlot]',
  hostDirectives: [
    {
      directive: InputOTPSlotPrimitive,
      inputs: ['aria-label', 'aria-labelledby', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'input-otp-slot', '[class]': 'computedClass()' },
})
class InputOTPSlot {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inputOtpSlotClassName, this.userClass()))
}

/** `<div uiInputOTPSeparator>`: the Base UI separator with lucide's `Minus`. */
@Component({
  selector: '[uiInputOTPSeparator]',
  hostDirectives: [
    {
      directive: InputOTPSeparatorPrimitive,
      inputs: ['orientation', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'input-otp-separator', '[class]': 'computedClass()' },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
    </svg>
  `,
})
class InputOTPSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(inputOtpSeparatorClassName, this.userClass()),
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
