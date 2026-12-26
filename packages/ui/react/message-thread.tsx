'use client'

import type { VariantProps } from 'class-variance-authority'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-react/message-thread'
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

function MessageThread({ className, ...props }: MessageThreadPrimitive.Root.Props) {
  return (
    <MessageThreadPrimitive.Root
      data-slot="message-thread"
      className={cn(messageThreadClassName, className)}
      {...props}
    />
  )
}

function MessageThreadViewport({ className, ...props }: MessageThreadPrimitive.Viewport.Props) {
  return (
    <MessageThreadPrimitive.Viewport
      data-slot="message-thread-viewport"
      className={cn(messageThreadViewportClassName, className)}
      {...props}
    />
  )
}

function MessageThreadContent({ className, ...props }: MessageThreadPrimitive.Content.Props) {
  return (
    <MessageThreadPrimitive.Content
      data-slot="message-thread-content"
      className={cn(messageThreadContentClassName, className)}
      {...props}
    />
  )
}

function MessageThreadMessage({ className, ...props }: MessageThreadPrimitive.Message.Props) {
  return (
    <MessageThreadPrimitive.Message
      data-slot="message-thread-message"
      className={cn(messageThreadMessageClassName, className)}
      {...props}
    />
  )
}

function MessageThreadAuthor({ className, ...props }: MessageThreadPrimitive.Author.Props) {
  return (
    <MessageThreadPrimitive.Author
      data-slot="message-thread-author"
      className={cn(messageThreadAuthorClassName, className)}
      {...props}
    />
  )
}

function MessageThreadTime({ className, ...props }: MessageThreadPrimitive.Time.Props) {
  return (
    <MessageThreadPrimitive.Time
      data-slot="message-thread-time"
      className={cn(messageThreadTimeClassName, className)}
      {...props}
    />
  )
}

function MessageThreadBody({ className, ...props }: MessageThreadPrimitive.Body.Props) {
  return (
    <MessageThreadPrimitive.Body
      data-slot="message-thread-body"
      className={cn(messageThreadBodyClassName, className)}
      {...props}
    />
  )
}

function MessageThreadDateSeparator({
  className,
  ...props
}: MessageThreadPrimitive.DateSeparator.Props) {
  return (
    <MessageThreadPrimitive.DateSeparator
      data-slot="message-thread-date-separator"
      className={cn(messageThreadDateSeparatorClassName, className)}
      {...props}
    />
  )
}

function MessageThreadUnreadMarker({
  className,
  ...props
}: MessageThreadPrimitive.UnreadMarker.Props) {
  return (
    <MessageThreadPrimitive.UnreadMarker
      data-slot="message-thread-unread-marker"
      className={cn(messageThreadUnreadMarkerClassName, className)}
      {...props}
    />
  )
}

function MessageThreadBranches({ className, ...props }: MessageThreadPrimitive.Branches.Props) {
  return (
    <MessageThreadPrimitive.Branches
      data-slot="message-thread-branches"
      className={cn(messageThreadBranchesClassName, className)}
      {...props}
    />
  )
}

function MessageThreadBranchPrevious({
  className,
  variant = 'ghost',
  size = 'xs',
  ...props
}: MessageThreadPrimitive.BranchPrevious.Props & ButtonVariants) {
  return (
    <MessageThreadPrimitive.BranchPrevious
      data-slot="message-thread-branch-previous"
      className={cn(
        buttonVariants({ variant, size }),
        messageThreadBranchPreviousClassName,
        className,
      )}
      {...props}
    />
  )
}

function MessageThreadBranchNext({
  className,
  variant = 'ghost',
  size = 'xs',
  ...props
}: MessageThreadPrimitive.BranchNext.Props & ButtonVariants) {
  return (
    <MessageThreadPrimitive.BranchNext
      data-slot="message-thread-branch-next"
      className={cn(buttonVariants({ variant, size }), messageThreadBranchNextClassName, className)}
      {...props}
    />
  )
}

function MessageThreadBranchCount({
  className,
  ...props
}: MessageThreadPrimitive.BranchCount.Props) {
  return (
    <MessageThreadPrimitive.BranchCount
      data-slot="message-thread-branch-count"
      className={cn(messageThreadBranchCountClassName, className)}
      {...props}
    />
  )
}

function MessageThreadJumpToEnd({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: MessageThreadPrimitive.JumpToEnd.Props & ButtonVariants) {
  return (
    <MessageThreadPrimitive.JumpToEnd
      data-slot="message-thread-jump-to-end"
      className={cn(buttonVariants({ variant, size }), messageThreadJumpToEndClassName, className)}
      {...props}
    />
  )
}

function MessageThreadStatus({ className, ...props }: MessageThreadPrimitive.Status.Props) {
  return (
    <MessageThreadPrimitive.Status
      data-slot="message-thread-status"
      className={cn(messageThreadStatusClassName, className)}
      {...props}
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
