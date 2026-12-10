import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { PasswordInput as PasswordInputPrimitive } from '@hamur/ui-solid/password-input'
import type {
  PasswordInputIndicatorProps,
  PasswordInputInputProps,
  PasswordInputRootProps,
  PasswordInputToggleProps,
} from '@hamur/ui-solid/password-input'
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

function SvgIcon(props: ComponentProps<'svg'>) {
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
      {...props}
    />
  )
}

function PasswordInput(props: PasswordInputRootProps) {
  const rest = omit(props, 'class')
  return (
    <PasswordInputPrimitive.Root
      data-slot="password-input"
      class={cn(passwordInputClassName, props.class)}
      {...rest}
    />
  )
}

function PasswordInputInput(props: PasswordInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <PasswordInputPrimitive.Input
      data-slot="password-input-input"
      class={cn(passwordInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function PasswordInputToggle(props: PasswordInputToggleProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <PasswordInputPrimitive.Toggle
      data-slot="password-input-toggle"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        passwordInputToggleClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? <PasswordInputIndicator />}
    </PasswordInputPrimitive.Toggle>
  )
}

function PasswordInputIndicator(props: PasswordInputIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <PasswordInputPrimitive.Indicator
      data-slot="password-input-indicator"
      class={cn(passwordInputIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={passwordInputIndicatorEyeClassName}>
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
          </SvgIcon>
          <SvgIcon class={passwordInputIndicatorEyeOffClassName}>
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
