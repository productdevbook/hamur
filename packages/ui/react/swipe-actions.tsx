'use client'

import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-react/swipe-actions'
import {
  swipeActionsClassName,
  swipeActionsContentClassName,
  swipeActionsActionsClassName,
  swipeActionsActionClassName,
  swipeActionsTriggerClassName,
} from '../styles/swipe-actions.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SwipeActions({ className, ...props }: SwipeActionsPrimitive.Root.Props) {
  return (
    <SwipeActionsPrimitive.Root
      data-slot="swipe-actions"
      className={cn(swipeActionsClassName, className)}
      {...props}
    />
  )
}

function SwipeActionsContent({ className, ...props }: SwipeActionsPrimitive.Content.Props) {
  return (
    <SwipeActionsPrimitive.Content
      data-slot="swipe-actions-content"
      className={cn(swipeActionsContentClassName, className)}
      {...props}
    />
  )
}

function SwipeActionsActions({ className, ...props }: SwipeActionsPrimitive.Actions.Props) {
  return (
    <SwipeActionsPrimitive.Actions
      data-slot="swipe-actions-actions"
      className={cn(swipeActionsActionsClassName, className)}
      {...props}
    />
  )
}

function SwipeActionsAction({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: SwipeActionsPrimitive.Action.Props & ButtonVariants) {
  return (
    <SwipeActionsPrimitive.Action
      data-slot="swipe-actions-action"
      className={cn(buttonVariants({ variant, size }), swipeActionsActionClassName, className)}
      {...props}
    />
  )
}

function SwipeActionsTrigger({
  className,
  variant = 'ghost',
  size = 'sm',
  ...props
}: SwipeActionsPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <SwipeActionsPrimitive.Trigger
      data-slot="swipe-actions-trigger"
      className={cn(buttonVariants({ variant, size }), swipeActionsTriggerClassName, className)}
      {...props}
    />
  )
}

export {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
}
