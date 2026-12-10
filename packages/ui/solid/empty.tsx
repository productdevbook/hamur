import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import type { VariantProps } from 'class-variance-authority'
import {
  emptyClassName,
  emptyContentClassName,
  emptyDescriptionClassName,
  emptyHeaderClassName,
  emptyMediaVariants,
  emptyTitleClassName,
} from '../styles/empty.ts'
import { cn } from '../styles/utils.ts'

function Empty(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="empty" class={cn(emptyClassName, props.class)} {...rest} />
}

function EmptyHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="empty-header" class={cn(emptyHeaderClassName, props.class)} {...rest} />
}

function EmptyMedia(props: ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>) {
  const rest = omit(props, 'class', 'variant')
  return (
    <div
      data-slot="empty-icon"
      data-variant={props.variant ?? 'default'}
      class={cn(emptyMediaVariants({ variant: props.variant ?? 'default', class: props.class }))}
      {...rest}
    />
  )
}

function EmptyTitle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="empty-title" class={cn(emptyTitleClassName, props.class)} {...rest} />
}

function EmptyDescription(props: ComponentProps<'p'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="empty-description"
      class={cn(emptyDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function EmptyContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="empty-content" class={cn(emptyContentClassName, props.class)} {...rest} />
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia }
