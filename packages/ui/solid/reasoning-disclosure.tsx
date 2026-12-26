import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-solid/reasoning-disclosure'
import type {
  ReasoningDisclosurePanelProps,
  ReasoningDisclosureRootProps,
  ReasoningDisclosureStatusProps,
  ReasoningDisclosureTimeProps,
  ReasoningDisclosureTriggerProps,
  ReasoningDisclosureViewportProps,
} from '@hamur/ui-solid/reasoning-disclosure'
import {
  reasoningDisclosureClassName,
  reasoningDisclosurePanelClassName,
  reasoningDisclosureStatusClassName,
  reasoningDisclosureTimeClassName,
  reasoningDisclosureTriggerClassName,
  reasoningDisclosureViewportClassName,
} from '../styles/reasoning-disclosure.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function ReasoningDisclosure(props: ReasoningDisclosureRootProps) {
  const rest = omit(props, 'class')
  return (
    <ReasoningDisclosurePrimitive.Root
      data-slot="reasoning-disclosure"
      class={cn(reasoningDisclosureClassName, props.class)}
      {...rest}
    />
  )
}

function ReasoningDisclosureTrigger(props: ReasoningDisclosureTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ReasoningDisclosurePrimitive.Trigger
      data-slot="reasoning-disclosure-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'default' }),
        reasoningDisclosureTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function ReasoningDisclosureTime(props: ReasoningDisclosureTimeProps) {
  const rest = omit(props, 'class')
  return (
    <ReasoningDisclosurePrimitive.Time
      data-slot="reasoning-disclosure-time"
      class={cn(reasoningDisclosureTimeClassName, props.class)}
      {...rest}
    />
  )
}

function ReasoningDisclosurePanel(props: ReasoningDisclosurePanelProps) {
  const rest = omit(props, 'class')
  return (
    <ReasoningDisclosurePrimitive.Panel
      data-slot="reasoning-disclosure-panel"
      class={cn(reasoningDisclosurePanelClassName, props.class)}
      {...rest}
    />
  )
}

function ReasoningDisclosureViewport(props: ReasoningDisclosureViewportProps) {
  const rest = omit(props, 'class')
  return (
    <ReasoningDisclosurePrimitive.Viewport
      data-slot="reasoning-disclosure-viewport"
      class={cn(reasoningDisclosureViewportClassName, props.class)}
      {...rest}
    />
  )
}

function ReasoningDisclosureStatus(props: ReasoningDisclosureStatusProps) {
  const rest = omit(props, 'class')
  return (
    <ReasoningDisclosurePrimitive.Status
      data-slot="reasoning-disclosure-status"
      class={cn(reasoningDisclosureStatusClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ReasoningDisclosure,
  ReasoningDisclosurePanel,
  ReasoningDisclosureStatus,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
}
