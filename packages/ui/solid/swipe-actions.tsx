import { omit } from 'solid-js'
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-solid/swipe-actions'
import type {
  SwipeActionsRootProps,
  SwipeActionsContentProps,
  SwipeActionsActionsProps,
  SwipeActionsActionProps,
  SwipeActionsTriggerProps,
} from '@hamur/ui-solid/swipe-actions'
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

function SwipeActions(props: SwipeActionsRootProps) {
  const rest = omit(props, 'class')
  return (
    <SwipeActionsPrimitive.Root
      data-slot="swipe-actions"
      class={cn(swipeActionsClassName, props.class)}
      {...rest}
    />
  )
}

function SwipeActionsContent(props: SwipeActionsContentProps) {
  const rest = omit(props, 'class')
  return (
    <SwipeActionsPrimitive.Content
      data-slot="swipe-actions-content"
      class={cn(swipeActionsContentClassName, props.class)}
      {...rest}
    />
  )
}

function SwipeActionsActions(props: SwipeActionsActionsProps) {
  const rest = omit(props, 'class')
  return (
    <SwipeActionsPrimitive.Actions
      data-slot="swipe-actions-actions"
      class={cn(swipeActionsActionsClassName, props.class)}
      {...rest}
    />
  )
}

function SwipeActionsAction(props: SwipeActionsActionProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SwipeActionsPrimitive.Action
      data-slot="swipe-actions-action"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        swipeActionsActionClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function SwipeActionsTrigger(props: SwipeActionsTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SwipeActionsPrimitive.Trigger
      data-slot="swipe-actions-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'sm' }),
        swipeActionsTriggerClassName,
        props.class,
      )}
      {...rest}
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
