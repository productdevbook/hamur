'use client'

import type * as React from 'react'
import { PromptInput as PromptInputPrimitive } from '@hamur/ui-react/prompt-input'
import type { VariantProps } from 'class-variance-authority'
import {
  promptInputClassName,
  promptInputInputClassName,
  promptInputSendIconClassName,
  promptInputStopIconClassName,
  promptInputSubmitClassName,
} from '../styles/prompt-input.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// No shadcn item: one name per Base UI part.

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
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

function PromptInput({ className, ...props }: PromptInputPrimitive.Root.Props) {
  return (
    <PromptInputPrimitive.Root
      data-slot="prompt-input"
      className={cn(promptInputClassName, className)}
      {...props}
    />
  )
}

function PromptInputInput({ className, ...props }: PromptInputPrimitive.Input.Props) {
  return (
    <PromptInputPrimitive.Input
      data-slot="prompt-input-input"
      className={cn(promptInputInputClassName, className)}
      {...props}
    />
  )
}

function PromptInputSubmit({
  className,
  children,
  variant = 'default',
  size = 'icon',
  ...props
}: PromptInputPrimitive.Submit.Props & ButtonVariants) {
  return (
    <PromptInputPrimitive.Submit
      data-slot="prompt-input-submit"
      className={cn(buttonVariants({ variant, size }), promptInputSubmitClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={promptInputSendIconClassName}>
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </SvgIcon>
          <SvgIcon className={promptInputStopIconClassName}>
            <rect width="14" height="14" x="5" y="5" rx="2" />
          </SvgIcon>
        </>
      )}
    </PromptInputPrimitive.Submit>
  )
}

export { PromptInput, PromptInputInput, PromptInputSubmit }
