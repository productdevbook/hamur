'use client'

import type { VariantProps } from 'class-variance-authority'
import { ReasoningDisclosure as ReasoningDisclosurePrimitive } from '@hamur/ui-react/reasoning-disclosure'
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

function ReasoningDisclosure({ className, ...props }: ReasoningDisclosurePrimitive.Root.Props) {
  return (
    <ReasoningDisclosurePrimitive.Root
      data-slot="reasoning-disclosure"
      className={cn(reasoningDisclosureClassName, className)}
      {...props}
    />
  )
}

function ReasoningDisclosureTrigger({
  className,
  variant = 'ghost',
  size = 'default',
  ...props
}: ReasoningDisclosurePrimitive.Trigger.Props & ButtonVariants) {
  return (
    <ReasoningDisclosurePrimitive.Trigger
      data-slot="reasoning-disclosure-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        reasoningDisclosureTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function ReasoningDisclosureTime({ className, ...props }: ReasoningDisclosurePrimitive.Time.Props) {
  return (
    <ReasoningDisclosurePrimitive.Time
      data-slot="reasoning-disclosure-time"
      className={cn(reasoningDisclosureTimeClassName, className)}
      {...props}
    />
  )
}

function ReasoningDisclosurePanel({
  className,
  ...props
}: ReasoningDisclosurePrimitive.Panel.Props) {
  return (
    <ReasoningDisclosurePrimitive.Panel
      data-slot="reasoning-disclosure-panel"
      className={cn(reasoningDisclosurePanelClassName, className)}
      {...props}
    />
  )
}

function ReasoningDisclosureViewport({
  className,
  ...props
}: ReasoningDisclosurePrimitive.Viewport.Props) {
  return (
    <ReasoningDisclosurePrimitive.Viewport
      data-slot="reasoning-disclosure-viewport"
      className={cn(reasoningDisclosureViewportClassName, className)}
      {...props}
    />
  )
}

function ReasoningDisclosureStatus({
  className,
  ...props
}: ReasoningDisclosurePrimitive.Status.Props) {
  return (
    <ReasoningDisclosurePrimitive.Status
      data-slot="reasoning-disclosure-status"
      className={cn(reasoningDisclosureStatusClassName, className)}
      {...props}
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
