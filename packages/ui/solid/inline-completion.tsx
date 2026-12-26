import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-solid/inline-completion'
import type {
  InlineCompletionAcceptProps,
  InlineCompletionGhostProps,
  InlineCompletionInputProps,
  InlineCompletionRootProps,
} from '@hamur/ui-solid/inline-completion'
import {
  inlineCompletionAcceptClassName,
  inlineCompletionClassName,
  inlineCompletionGhostClassName,
  inlineCompletionInputClassName,
} from '../styles/inline-completion.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function InlineCompletion(props: InlineCompletionRootProps) {
  const rest = omit(props, 'class')
  return (
    <InlineCompletionPrimitive.Root
      data-slot="inline-completion"
      class={cn(inlineCompletionClassName, props.class)}
      {...rest}
    />
  )
}

function InlineCompletionInput(props: InlineCompletionInputProps) {
  const rest = omit(props, 'class')
  return (
    <InlineCompletionPrimitive.Input
      data-slot="inline-completion-input"
      class={cn(inlineCompletionInputClassName, props.class)}
      {...rest}
    />
  )
}

function InlineCompletionGhost(props: InlineCompletionGhostProps) {
  const rest = omit(props, 'class')
  return (
    <InlineCompletionPrimitive.Ghost
      data-slot="inline-completion-ghost"
      class={cn(inlineCompletionGhostClassName, props.class)}
      {...rest}
    />
  )
}

function InlineCompletionAccept(props: InlineCompletionAcceptProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <InlineCompletionPrimitive.Accept
      data-slot="inline-completion-accept"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        inlineCompletionAcceptClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export { InlineCompletion, InlineCompletionAccept, InlineCompletionGhost, InlineCompletionInput }
