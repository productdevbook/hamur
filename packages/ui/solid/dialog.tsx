import { omit, Show } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Dialog as DialogPrimitive } from '@hamur/ui-solid/dialog'
import type {
  DialogBackdropProps,
  DialogCloseProps,
  DialogDescriptionProps,
  DialogPopupProps,
  DialogPortalProps,
  DialogRootProps,
  DialogTitleProps,
  DialogTriggerProps,
} from '@hamur/ui-solid/dialog'
import {
  dialogCloseLabelClassName,
  dialogContentClassName,
  dialogContentCloseClassName,
  dialogDescriptionClassName,
  dialogFooterClassName,
  dialogHeaderClassName,
  dialogOverlayClassName,
  dialogTitleClassName,
} from '../styles/dialog.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

function Dialog(props: DialogRootProps) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger(props: DialogTriggerProps) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal(props: DialogPortalProps) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose(props: DialogCloseProps) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay(props: DialogBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      class={cn(dialogOverlayClassName, props.class)}
      {...rest}
    />
  )
}

function XIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

function DialogContent(
  props: DialogPopupProps & {
    showCloseButton?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'showCloseButton')
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        class={cn(dialogContentClassName, props.class)}
        {...rest}
      >
        {props.children}
        <Show when={props.showCloseButton ?? true}>
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={(closeProps) => (
              <Button
                variant="ghost"
                size="icon-sm"
                {...closeProps}
                class={dialogContentCloseClassName}
              />
            )}
          >
            <XIcon />
            <span class={dialogCloseLabelClassName}>Close</span>
          </DialogPrimitive.Close>
        </Show>
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="dialog-header" class={cn(dialogHeaderClassName, props.class)} {...rest} />
}

function DialogFooter(
  props: ComponentProps<'div'> & {
    showCloseButton?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'showCloseButton')
  return (
    <div data-slot="dialog-footer" class={cn(dialogFooterClassName, props.class)} {...rest}>
      {props.children}
      <Show when={props.showCloseButton}>
        <DialogPrimitive.Close
          data-slot="button"
          render={(closeProps) => <Button variant="outline" {...closeProps} />}
        >
          Close
        </DialogPrimitive.Close>
      </Show>
    </div>
  )
}

function DialogTitle(props: DialogTitleProps) {
  const rest = omit(props, 'class')
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      class={cn(dialogTitleClassName, props.class)}
      {...rest}
    />
  )
}

function DialogDescription(props: DialogDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      class={cn(dialogDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
