import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { OTPField as OTPFieldPrimitive } from '@hamur/ui-solid/otp-field'
import type {
  OTPFieldInputProps,
  OTPFieldRootProps,
  OTPFieldSeparatorProps,
} from '@hamur/ui-solid/otp-field'
import {
  inputOtpClassName,
  inputOtpGroupClassName,
  inputOtpSeparatorClassName,
  inputOtpSlotClassName,
} from '../styles/input-otp.ts'
import { cn } from '../styles/utils.ts'

// shadcn's names over Base UI's OTP Field: `InputOTP` is the root (`length`, not input-otp's
// `maxLength`; `class` styles the container, so there is no `containerClassName`), and each
// `InputOTPSlot` is an OTP Field input that takes its index from its order, so it has no `index`.

function InputOTP(props: OTPFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <OTPFieldPrimitive.Root
      data-slot="input-otp"
      spellcheck="false"
      class={cn(inputOtpClassName, props.class)}
      {...rest}
    />
  )
}

function InputOTPGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="input-otp-group" class={cn(inputOtpGroupClassName, props.class)} {...rest} />
  )
}

function InputOTPSlot(props: OTPFieldInputProps) {
  const rest = omit(props, 'class')
  return (
    <OTPFieldPrimitive.Input
      data-slot="input-otp-slot"
      class={cn(inputOtpSlotClassName, props.class)}
      {...rest}
    />
  )
}

// lucide's `Minus`, inline (10 · As built, BN-309).
function MinusIcon() {
  return (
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
  )
}

function InputOTPSeparator(props: OTPFieldSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <OTPFieldPrimitive.Separator
      data-slot="input-otp-separator"
      class={cn(inputOtpSeparatorClassName, props.class)}
      {...rest}
    >
      <MinusIcon />
    </OTPFieldPrimitive.Separator>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
