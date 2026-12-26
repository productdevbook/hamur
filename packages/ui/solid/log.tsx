import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { Log as LogPrimitive } from '@hamur/ui-solid/log'
import type {
  LogContentProps,
  LogItemProps,
  LogJumpToEndProps,
  LogRootProps,
  LogStatusProps,
  LogViewportProps,
} from '@hamur/ui-solid/log'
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

function Log(props: LogRootProps) {
  const rest = omit(props, 'class')
  return <LogPrimitive.Root data-slot="log" class={cn(logClassName, props.class)} {...rest} />
}

function LogViewport(props: LogViewportProps) {
  const rest = omit(props, 'class')
  return (
    <LogPrimitive.Viewport
      data-slot="log-viewport"
      class={cn(logViewportClassName, props.class)}
      {...rest}
    />
  )
}

function LogContent(props: LogContentProps) {
  const rest = omit(props, 'class')
  return (
    <LogPrimitive.Content
      data-slot="log-content"
      class={cn(logContentClassName, props.class)}
      {...rest}
    />
  )
}

function LogItem(props: LogItemProps) {
  const rest = omit(props, 'class')
  return (
    <LogPrimitive.Item data-slot="log-item" class={cn(logItemClassName, props.class)} {...rest} />
  )
}

function LogJumpToEnd(props: LogJumpToEndProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <LogPrimitive.JumpToEnd
      data-slot="log-jump-to-end"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        logJumpToEndClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function LogStatus(props: LogStatusProps) {
  const rest = omit(props, 'class')
  return (
    <LogPrimitive.Status
      data-slot="log-status"
      class={cn(logStatusClassName, props.class)}
      {...rest}
    />
  )
}

export { Log, LogContent, LogItem, LogJumpToEnd, LogStatus, LogViewport }
