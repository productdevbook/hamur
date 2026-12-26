'use client'

import type { VariantProps } from 'class-variance-authority'
import { Log as LogPrimitive } from '@hamur/ui-react/log'
import {
  logClassName,
  logContentClassName,
  logItemClassName,
  logJumpToEndClassName,
  logStatusClassName,
  logViewportClassName,
} from '../styles/log.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function Log({ className, ...props }: LogPrimitive.Root.Props) {
  return <LogPrimitive.Root data-slot="log" className={cn(logClassName, className)} {...props} />
}

function LogViewport({ className, ...props }: LogPrimitive.Viewport.Props) {
  return (
    <LogPrimitive.Viewport
      data-slot="log-viewport"
      className={cn(logViewportClassName, className)}
      {...props}
    />
  )
}

function LogContent({ className, ...props }: LogPrimitive.Content.Props) {
  return (
    <LogPrimitive.Content
      data-slot="log-content"
      className={cn(logContentClassName, className)}
      {...props}
    />
  )
}

function LogItem({ className, ...props }: LogPrimitive.Item.Props) {
  return (
    <LogPrimitive.Item
      data-slot="log-item"
      className={cn(logItemClassName, className)}
      {...props}
    />
  )
}

function LogJumpToEnd({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: LogPrimitive.JumpToEnd.Props & ButtonVariants) {
  return (
    <LogPrimitive.JumpToEnd
      data-slot="log-jump-to-end"
      className={cn(buttonVariants({ variant, size }), logJumpToEndClassName, className)}
      {...props}
    />
  )
}

function LogStatus({ className, ...props }: LogPrimitive.Status.Props) {
  return (
    <LogPrimitive.Status
      data-slot="log-status"
      className={cn(logStatusClassName, className)}
      {...props}
    />
  )
}

export { Log, LogContent, LogItem, LogJumpToEnd, LogStatus, LogViewport }
