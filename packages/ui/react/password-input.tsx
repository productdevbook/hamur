'use client'

import type * as React from 'react'
import { PasswordInput as PasswordInputPrimitive } from '@hamur/ui-react/password-input'
import type { VariantProps } from 'class-variance-authority'
import {
  passwordInputClassName,
  passwordInputIndicatorClassName,
  passwordInputIndicatorEyeClassName,
  passwordInputIndicatorEyeOffClassName,
  passwordInputInputClassName,
  passwordInputToggleClassName,
} from '../styles/password-input.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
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
      {...props}
    >
      {children}
    </svg>
  )
}

function PasswordInput({ className, ...props }: PasswordInputPrimitive.Root.Props) {
  return (
    <PasswordInputPrimitive.Root
      data-slot="password-input"
      className={cn(passwordInputClassName, className)}
      {...props}
    />
  )
}

function PasswordInputInput({ className, ...props }: PasswordInputPrimitive.Input.Props) {
  return (
    <PasswordInputPrimitive.Input
      data-slot="password-input-input"
      className={cn(passwordInputInputClassName, className)}
      {...props}
    />
  )
}

function PasswordInputToggle({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: PasswordInputPrimitive.Toggle.Props & ButtonVariants) {
  return (
    <PasswordInputPrimitive.Toggle
      data-slot="password-input-toggle"
      className={cn(buttonVariants({ variant, size }), passwordInputToggleClassName, className)}
      {...props}
    >
      {children ?? <PasswordInputIndicator />}
    </PasswordInputPrimitive.Toggle>
  )
}

function PasswordInputIndicator({
  className,
  children,
  ...props
}: PasswordInputPrimitive.Indicator.Props) {
  return (
    <PasswordInputPrimitive.Indicator
      data-slot="password-input-indicator"
      className={cn(passwordInputIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={passwordInputIndicatorEyeClassName}>
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
          </SvgIcon>
          <SvgIcon className={passwordInputIndicatorEyeOffClassName}>
            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
            <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
            <path d="m2 2 20 20" />
          </SvgIcon>
        </>
      )}
    </PasswordInputPrimitive.Indicator>
  )
}

export { PasswordInput, PasswordInputIndicator, PasswordInputInput, PasswordInputToggle }
