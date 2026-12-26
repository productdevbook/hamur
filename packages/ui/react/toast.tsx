'use client'

import * as React from 'react'
import { Toast as ToastPrimitive } from '@hamur/ui-react/toast'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function XIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </SvgIcon>
  )
}

function CircleCheckIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  )
}

function InfoIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </SvgIcon>
  )
}

function TriangleAlertIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </SvgIcon>
  )
}

function OctagonXIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m15 9-6 6" />
      <path d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z" />
      <path d="m9 9 6 6" />
    </SvgIcon>
  )
}

function Loader2Icon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </SvgIcon>
  )
}

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={cn(toastViewportClassName, className)}
      {...props}
    />
  )
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root data-slot="toast" className={cn(toastClassName, className)} {...props} />
  )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(toastContentClassName, className)}
      {...props}
    />
  )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn(toastTitleClassName, className)}
      {...props}
    />
  )
}

function ToastDescription({ className, ...props }: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn(toastDescriptionClassName, className)}
      {...props}
    />
  )
}

function ToastAction({
  className,
  render = <Button variant="outline" size="sm" />,
  ...props
}: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={render}
      className={cn(toastActionClassName, className)}
      {...props}
    />
  )
}

function ToastClose({
  className,
  children,
  render = <Button variant="ghost" size="icon-sm" />,
  ...props
}: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label="Close toast"
      render={render}
      className={cn(toastCloseClassName, className)}
      {...props}
    >
      {children ?? <XIcon />}
    </ToastPrimitive.Close>
  )
}

// The icon of a toast's `type`, as base-vega's: none for a type it does not know.
function ToastIcon({ type }: { type: string | undefined }) {
  const icon =
    type === 'success' ? (
      <CircleCheckIcon />
    ) : type === 'info' ? (
      <InfoIcon />
    ) : type === 'warning' ? (
      <TriangleAlertIcon />
    ) : type === 'error' ? (
      <OctagonXIcon className={toastIconErrorClassName} />
    ) : type === 'loading' ? (
      <Loader2Icon className={toastIconLoadingClassName} />
    ) : null

  if (!icon) {
    return null
  }

  return (
    <span data-slot="toast-icon" className={toastIconClassName}>
      {icon}
    </span>
  )
}

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((toastItem) => (
    <Toast key={toastItem.id} toast={toastItem}>
      <ToastContent>
        <ToastIcon type={toastItem.type} />
        <div className={toastTextClassName}>
          <ToastTitle />
          <ToastDescription />
        </div>
        <ToastAction />
        <ToastClose />
      </ToastContent>
    </Toast>
  ))
}

function Toaster({ children, toastManager = toast, ...props }: ToastPrimitive.Provider.Props) {
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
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

function ToastPositioner({
  className,
  ...props
}: React.ComponentProps<typeof ToastPrimitive.Positioner>) {
  return (
    <ToastPrimitive.Positioner
      data-slot="toast-positioner"
      className={cn(toastPositionerClassName, className)}
      {...props}
    />
  )
}

function ToastArrow({ className, ...props }: React.ComponentProps<typeof ToastPrimitive.Arrow>) {
  return (
    <ToastPrimitive.Arrow
      data-slot="toast-arrow"
      className={cn(toastArrowClassName, className)}
      {...props}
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
