import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { AlertDialog as AlertDialogPrimitive } from '@hamur/ui-solid/alert-dialog'
import type {
  AlertDialogBackdropProps,
  AlertDialogCloseProps,
  AlertDialogDescriptionProps,
  AlertDialogPopupProps,
  AlertDialogPortalProps,
  AlertDialogRootProps,
  AlertDialogTitleProps,
  AlertDialogTriggerProps,
} from '@hamur/ui-solid/alert-dialog'
import {
  alertDialogContentClassName,
  alertDialogDescriptionClassName,
  alertDialogFooterClassName,
  alertDialogHeaderClassName,
  alertDialogMediaClassName,
  alertDialogOverlayClassName,
  alertDialogTitleClassName,
} from '../styles/alert-dialog.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

function AlertDialog(props: AlertDialogRootProps) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
}

function AlertDialogTrigger(props: AlertDialogTriggerProps) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
}

function AlertDialogPortal(props: AlertDialogPortalProps) {
  return <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
}

function AlertDialogOverlay(props: AlertDialogBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <AlertDialogPrimitive.Backdrop
      data-slot="alert-dialog-overlay"
      class={cn(alertDialogOverlayClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogContent(
  props: AlertDialogPopupProps & {
    size?: 'default' | 'sm'
  },
) {
  const rest = omit(props, 'class', 'size')
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        data-size={props.size ?? 'default'}
        class={cn(alertDialogContentClassName, props.class)}
        {...rest}
      />
    </AlertDialogPortal>
  )
}

function AlertDialogHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="alert-dialog-header"
      class={cn(alertDialogHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="alert-dialog-footer"
      class={cn(alertDialogFooterClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogMedia(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="alert-dialog-media"
      class={cn(alertDialogMediaClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogTitle(props: AlertDialogTitleProps) {
  const rest = omit(props, 'class')
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      class={cn(alertDialogTitleClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogDescription(props: AlertDialogDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      class={cn(alertDialogDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function AlertDialogAction(props: ComponentProps<typeof Button>) {
  const rest = omit(props, 'class')
  return <Button data-slot="alert-dialog-action" class={cn(props.class)} {...rest} />
}

function AlertDialogCancel(
  props: AlertDialogCloseProps & Pick<ComponentProps<typeof Button>, 'variant' | 'size'>,
) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      class={cn(props.class)}
      render={(closeProps) => (
        <Button
          variant={props.variant ?? 'outline'}
          size={props.size ?? 'default'}
          {...closeProps}
        />
      )}
      {...rest}
    />
  )
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
}
