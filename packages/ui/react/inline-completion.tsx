'use client'

import type { VariantProps } from 'class-variance-authority'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-react/inline-completion'
import {
  inlineCompletionAcceptClassName,
  inlineCompletionClassName,
  inlineCompletionGhostClassName,
  inlineCompletionInputClassName,
} from '../styles/inline-completion.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function InlineCompletion({ className, ...props }: InlineCompletionPrimitive.Root.Props) {
  return (
    <InlineCompletionPrimitive.Root
      data-slot="inline-completion"
      className={cn(inlineCompletionClassName, className)}
      {...props}
    />
  )
}

function InlineCompletionInput({ className, ...props }: InlineCompletionPrimitive.Input.Props) {
  return (
    <InlineCompletionPrimitive.Input
      data-slot="inline-completion-input"
      className={cn(inlineCompletionInputClassName, className)}
      {...props}
    />
  )
}

function InlineCompletionGhost({ className, ...props }: InlineCompletionPrimitive.Ghost.Props) {
  return (
    <InlineCompletionPrimitive.Ghost
      data-slot="inline-completion-ghost"
      className={cn(inlineCompletionGhostClassName, className)}
      {...props}
    />
  )
}

function InlineCompletionAccept({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: InlineCompletionPrimitive.Accept.Props & ButtonVariants) {
  return (
    <InlineCompletionPrimitive.Accept
      data-slot="inline-completion-accept"
      className={cn(buttonVariants({ variant, size }), inlineCompletionAcceptClassName, className)}
      {...props}
    />
  )
}

export { InlineCompletion, InlineCompletionAccept, InlineCompletionGhost, InlineCompletionInput }
