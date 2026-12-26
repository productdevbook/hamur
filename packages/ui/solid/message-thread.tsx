import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-solid/message-thread'
import type {
  MessageThreadAuthorProps,
  MessageThreadBodyProps,
  MessageThreadBranchCountProps,
  MessageThreadBranchNextProps,
  MessageThreadBranchPreviousProps,
  MessageThreadBranchesProps,
  MessageThreadContentProps,
  MessageThreadDateSeparatorProps,
  MessageThreadJumpToEndProps,
  MessageThreadMessageProps,
  MessageThreadRootProps,
  MessageThreadStatusProps,
  MessageThreadTimeProps,
  MessageThreadUnreadMarkerProps,
  MessageThreadViewportProps,
} from '@hamur/ui-solid/message-thread'
import {
  messageThreadAuthorClassName,
  messageThreadBodyClassName,
  messageThreadBranchCountClassName,
  messageThreadBranchNextClassName,
  messageThreadBranchPreviousClassName,
  messageThreadBranchesClassName,
  messageThreadClassName,
  messageThreadContentClassName,
  messageThreadDateSeparatorClassName,
  messageThreadJumpToEndClassName,
  messageThreadMessageClassName,
  messageThreadStatusClassName,
  messageThreadTimeClassName,
  messageThreadUnreadMarkerClassName,
  messageThreadViewportClassName,
} from '../styles/message-thread.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function MessageThread(props: MessageThreadRootProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Root
      data-slot="message-thread"
      class={cn(messageThreadClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadViewport(props: MessageThreadViewportProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Viewport
      data-slot="message-thread-viewport"
      class={cn(messageThreadViewportClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadContent(props: MessageThreadContentProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Content
      data-slot="message-thread-content"
      class={cn(messageThreadContentClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadMessage(props: MessageThreadMessageProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Message
      data-slot="message-thread-message"
      class={cn(messageThreadMessageClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadAuthor(props: MessageThreadAuthorProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Author
      data-slot="message-thread-author"
      class={cn(messageThreadAuthorClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadTime(props: MessageThreadTimeProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Time
      data-slot="message-thread-time"
      class={cn(messageThreadTimeClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadBody(props: MessageThreadBodyProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Body
      data-slot="message-thread-body"
      class={cn(messageThreadBodyClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadDateSeparator(props: MessageThreadDateSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.DateSeparator
      data-slot="message-thread-date-separator"
      class={cn(messageThreadDateSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadUnreadMarker(props: MessageThreadUnreadMarkerProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.UnreadMarker
      data-slot="message-thread-unread-marker"
      class={cn(messageThreadUnreadMarkerClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadBranches(props: MessageThreadBranchesProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Branches
      data-slot="message-thread-branches"
      class={cn(messageThreadBranchesClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadBranchPrevious(props: MessageThreadBranchPreviousProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <MessageThreadPrimitive.BranchPrevious
      data-slot="message-thread-branch-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'xs' }),
        messageThreadBranchPreviousClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function MessageThreadBranchNext(props: MessageThreadBranchNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <MessageThreadPrimitive.BranchNext
      data-slot="message-thread-branch-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'xs' }),
        messageThreadBranchNextClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function MessageThreadBranchCount(props: MessageThreadBranchCountProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.BranchCount
      data-slot="message-thread-branch-count"
      class={cn(messageThreadBranchCountClassName, props.class)}
      {...rest}
    />
  )
}

function MessageThreadJumpToEnd(props: MessageThreadJumpToEndProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <MessageThreadPrimitive.JumpToEnd
      data-slot="message-thread-jump-to-end"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        messageThreadJumpToEndClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function MessageThreadStatus(props: MessageThreadStatusProps) {
  const rest = omit(props, 'class')
  return (
    <MessageThreadPrimitive.Status
      data-slot="message-thread-status"
      class={cn(messageThreadStatusClassName, props.class)}
      {...rest}
    />
  )
}

export {
  MessageThread,
  MessageThreadAuthor,
  MessageThreadBody,
  MessageThreadBranchCount,
  MessageThreadBranchNext,
  MessageThreadBranchPrevious,
  MessageThreadBranches,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadJumpToEnd,
  MessageThreadMessage,
  MessageThreadStatus,
  MessageThreadTime,
  MessageThreadUnreadMarker,
  MessageThreadViewport,
}
