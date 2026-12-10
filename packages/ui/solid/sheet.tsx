import { omit, Show } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Dialog as SheetPrimitive } from '@hamur/ui-solid/dialog'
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
  sheetCloseLabelClassName,
  sheetContentClassName,
  sheetContentCloseClassName,
  sheetDescriptionClassName,
  sheetFooterClassName,
  sheetHeaderClassName,
  sheetOverlayClassName,
  sheetTitleClassName,
} from '../styles/sheet.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

function Sheet(props: DialogRootProps) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger(props: DialogTriggerProps) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose(props: DialogCloseProps) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal(props: DialogPortalProps) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay(props: DialogBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      class={cn(sheetOverlayClassName, props.class)}
      {...rest}
    />
  )
}

// lucide's `X`, inline and hidden from assistive technology (10 · As built, BN-309).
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

// The popup's children go in beside the close button, so they are elements, not a function of the
// popup's state.
function SheetContent(
  props: Omit<DialogPopupProps, 'children'> & {
    children?: JSX.Element
    side?: 'top' | 'right' | 'bottom' | 'left'
    showCloseButton?: boolean
  },
) {
  const rest = omit(props, 'class', 'children', 'side', 'showCloseButton')
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={props.side ?? 'right'}
        class={cn(sheetContentClassName, props.class)}
        {...rest}
      >
        {props.children}
        <Show when={props.showCloseButton ?? true}>
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={(closeProps) => (
              <Button
                variant="ghost"
                size="icon-sm"
                {...closeProps}
                class={sheetContentCloseClassName}
              />
            )}
          >
            <XIcon />
            <span class={sheetCloseLabelClassName}>Close</span>
          </SheetPrimitive.Close>
        </Show>
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="sheet-header" class={cn(sheetHeaderClassName, props.class)} {...rest} />
}

function SheetFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="sheet-footer" class={cn(sheetFooterClassName, props.class)} {...rest} />
}

function SheetTitle(props: DialogTitleProps) {
  const rest = omit(props, 'class')
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      class={cn(sheetTitleClassName, props.class)}
      {...rest}
    />
  )
}

function SheetDescription(props: DialogDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      class={cn(sheetDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
}
