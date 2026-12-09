import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import type { VariantProps } from 'class-variance-authority'
import {
  alertActionClassName,
  alertDescriptionClassName,
  alertTitleClassName,
  alertVariants,
} from '../styles/alert.ts'
import { cn } from '../styles/utils.ts'

function Alert(props: ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  const rest = omit(props, 'class', 'variant')
  return (
    <div
      data-slot="alert"
      role="alert"
      class={cn(alertVariants({ variant: props.variant }), props.class)}
      {...rest}
    />
  )
}

function AlertTitle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="alert-title" class={cn(alertTitleClassName, props.class)} {...rest} />
}

function AlertDescription(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="alert-description"
      class={cn(alertDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function AlertAction(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="alert-action" class={cn(alertActionClassName, props.class)} {...rest} />
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
