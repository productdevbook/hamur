import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import {
  cardActionClassName,
  cardClassName,
  cardContentClassName,
  cardDescriptionClassName,
  cardFooterClassName,
  cardHeaderClassName,
  cardTitleClassName,
} from '../styles/card.ts'
import { cn } from '../styles/utils.ts'

function Card(props: ComponentProps<'div'> & { size?: 'default' | 'sm' }) {
  const rest = omit(props, 'class', 'size')
  return (
    <div
      data-slot="card"
      data-size={props.size ?? 'default'}
      class={cn(cardClassName, props.class)}
      {...rest}
    />
  )
}

function CardHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="card-header" class={cn(cardHeaderClassName, props.class)} {...rest} />
}

function CardTitle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="card-title" class={cn(cardTitleClassName, props.class)} {...rest} />
}

function CardDescription(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="card-description" class={cn(cardDescriptionClassName, props.class)} {...rest} />
  )
}

function CardAction(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="card-action" class={cn(cardActionClassName, props.class)} {...rest} />
}

function CardContent(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="card-content" class={cn(cardContentClassName, props.class)} {...rest} />
}

function CardFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="card-footer" class={cn(cardFooterClassName, props.class)} {...rest} />
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent }
