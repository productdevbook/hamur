'use client'

import type * as React from 'react'
import { OTPField as OTPFieldPrimitive } from '@hamur/ui-react/otp-field'
import {
  inputOtpClassName,
  inputOtpGroupClassName,
  inputOtpSeparatorClassName,
  inputOtpSlotClassName,
} from '../styles/input-otp.ts'
import { cn } from '../styles/utils.ts'

// shadcn's names over Base UI's OTP Field: `InputOTP` is the root (`length`, not input-otp's
// `maxLength`; `className` styles the container, so there is no `containerClassName`), and each
// `InputOTPSlot` is an OTP Field input that takes its index from its order, so it has no `index`.

function InputOTP({ className, ...props }: OTPFieldPrimitive.Root.Props) {
  return (
    <OTPFieldPrimitive.Root
      data-slot="input-otp"
      spellCheck={false}
      className={cn(inputOtpClassName, className)}
      {...props}
    />
  )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="input-otp-group" className={cn(inputOtpGroupClassName, className)} {...props} />
  )
}

function InputOTPSlot({ className, ...props }: OTPFieldPrimitive.Input.Props) {
  return (
    <OTPFieldPrimitive.Input
      data-slot="input-otp-slot"
      className={cn(inputOtpSlotClassName, className)}
      {...props}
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
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
    </svg>
  )
}

function InputOTPSeparator({ className, ...props }: OTPFieldPrimitive.Separator.Props) {
  return (
    <OTPFieldPrimitive.Separator
      data-slot="input-otp-separator"
      className={cn(inputOtpSeparatorClassName, className)}
      {...props}
    >
      <MinusIcon />
    </OTPFieldPrimitive.Separator>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
