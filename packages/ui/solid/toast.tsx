import { For, Match, omit, Show, Switch } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Toast as ToastPrimitive } from '@hamur/ui-solid/toast'
import type {
  ToastActionProps,
  ToastCloseProps,
  ToastContentProps,
  ToastDescriptionProps,
  ToastPortalProps,
  ToastProviderProps,
  ToastRootProps,
  ToastTitleProps,
  ToastViewportProps,
} from '@hamur/ui-solid/toast'
import {
  toastActionClassName,
  toastClassName,
  toastCloseClassName,
  toastContentClassName,
  toastDescriptionClassName,
  toastIconClassName,
  toastIconErrorClassName,
  toastIconLoadingClassName,
  toastTextClassName,
  toastTitleClassName,
  toastViewportClassName,
  toastPositionerClassName,
  toastArrowClassName,
} from '../styles/toast.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

// The manager `Toaster` uses unless given another: `toast.add({ title })` from anywhere shows a
// toast, as base-vega's does. It is Base UI's `createToastManager`, not state of this file's own.
const toast = ToastPrimitive.createToastManager()

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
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
      {...props}
    />
  )
}

function XIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </SvgIcon>
  )
}

function CircleCheckIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  )
}

function InfoIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </SvgIcon>
  )
}

function TriangleAlertIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </SvgIcon>
  )
}

function OctagonXIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m15 9-6 6" />
      <path d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z" />
      <path d="m9 9 6 6" />
    </SvgIcon>
  )
}

function Loader2Icon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </SvgIcon>
  )
}

function ToastProvider(props: ToastProviderProps) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal(props: ToastPortalProps) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport(props: ToastViewportProps) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      class={cn(toastViewportClassName, props.class)}
      {...rest}
    />
  )
}

function Toast(props: ToastRootProps) {
  const rest = omit(props, 'class')
  return <ToastPrimitive.Root data-slot="toast" class={cn(toastClassName, props.class)} {...rest} />
}

function ToastContent(props: ToastContentProps) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      class={cn(toastContentClassName, props.class)}
      {...rest}
    />
  )
}

function ToastTitle(props: ToastTitleProps) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      class={cn(toastTitleClassName, props.class)}
      {...rest}
    />
  )
}

function ToastDescription(props: ToastDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      class={cn(toastDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function ToastAction(props: ToastActionProps) {
  const rest = omit(props, 'class', 'render')
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={
        props.render ?? ((actionProps) => <Button variant="outline" size="sm" {...actionProps} />)
      }
      class={cn(toastActionClassName, props.class)}
      {...rest}
    />
  )
}

function ToastClose(props: ToastCloseProps) {
  const rest = omit(props, 'class', 'children', 'render')
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label="Close toast"
      render={
        props.render ?? ((closeProps) => <Button variant="ghost" size="icon-sm" {...closeProps} />)
      }
      class={cn(toastCloseClassName, props.class)}
      {...rest}
    >
      {props.children ?? <XIcon />}
    </ToastPrimitive.Close>
  )
}

const knownTypes = ['success', 'info', 'warning', 'error', 'loading']

// The icon of a toast's `type`, as base-vega's: none for a type it does not know.
function ToastIcon(props: { type: string | undefined }) {
  return (
    <Show when={knownTypes.includes(props.type ?? '')}>
      <span data-slot="toast-icon" class={toastIconClassName}>
        <Switch>
          <Match when={props.type === 'success'}>
            <CircleCheckIcon />
          </Match>
          <Match when={props.type === 'info'}>
            <InfoIcon />
          </Match>
          <Match when={props.type === 'warning'}>
            <TriangleAlertIcon />
          </Match>
          <Match when={props.type === 'error'}>
            <OctagonXIcon class={toastIconErrorClassName} />
          </Match>
          <Match when={props.type === 'loading'}>
            <Loader2Icon class={toastIconLoadingClassName} />
          </Match>
        </Switch>
      </span>
    </Show>
  )
}

function ToastList() {
  const manager = ToastPrimitive.useToastManager()

  return (
    <For each={manager.toasts} keyed={(toastItem) => toastItem.id}>
      {(toastItem) => (
        <Toast toast={toastItem()}>
          <ToastContent>
            <ToastIcon type={toastItem().type} />
            <div class={toastTextClassName}>
              <ToastTitle />
              <ToastDescription />
            </div>
            {/* A `render` function always renders (Solid cannot ask it for children), so the
                action is shown only for a toast with an action label, as React's renders it. */}
            <Show when={toastItem().actionProps?.children != null}>
              <ToastAction />
            </Show>
            <ToastClose />
          </ToastContent>
        </Toast>
      )}
    </For>
  )
}

function Toaster(props: ToastProviderProps) {
  const rest = omit(props, 'children', 'toastManager')
  return (
    <ToastProvider toastManager={props.toastManager ?? toast} {...rest}>
      {props.children}
      <ToastPortal>
        <ToastViewport>
          <ToastList />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  )
}

const createToastManager = ToastPrimitive.createToastManager
const useToastManager = ToastPrimitive.useToastManager

function ToastPositioner(props: ComponentProps<typeof ToastPrimitive.Positioner>) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Positioner
      data-slot="toast-positioner"
      class={cn(toastPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function ToastArrow(props: ComponentProps<typeof ToastPrimitive.Arrow>) {
  const rest = omit(props, 'class')
  return (
    <ToastPrimitive.Arrow
      data-slot="toast-arrow"
      class={cn(toastArrowClassName, props.class)}
      {...rest}
    />
  )
}

export {
  ToastArrow,
  ToastPositioner,
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
}
