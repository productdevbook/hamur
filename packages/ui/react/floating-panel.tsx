'use client'

import type * as React from 'react'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-react/floating-panel'
import type { VariantProps } from 'class-variance-authority'
import {
  floatingPanelBodyClassName,
  floatingPanelButtonClassName,
  floatingPanelCloseLabelClassName,
  floatingPanelDescriptionClassName,
  floatingPanelDragHandleClassName,
  floatingPanelMaximizeClassName,
  floatingPanelMaximizeIconClassName,
  floatingPanelPopupClassName,
  floatingPanelResizeHandleClassName,
  floatingPanelResizeHandleGripClassName,
  floatingPanelRestoreIconClassName,
  floatingPanelTitleClassName,
} from '../styles/floating-panel.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

// No shadcn item: one name per Base UI part (docs/design/log/floating-panel.md, decision 60).
function FloatingPanel<Payload = unknown>({
  ...props
}: FloatingPanelPrimitive.Root.Props<Payload>) {
  return <FloatingPanelPrimitive.Root {...props} />
}

function FloatingPanelTrigger({ ...props }: FloatingPanelPrimitive.Trigger.Props) {
  return <FloatingPanelPrimitive.Trigger data-slot="floating-panel-trigger" {...props} />
}

function FloatingPanelPortal({ ...props }: FloatingPanelPrimitive.Portal.Props) {
  return <FloatingPanelPrimitive.Portal data-slot="floating-panel-portal" {...props} />
}

function FloatingPanelPopup({ className, ...props }: FloatingPanelPrimitive.Popup.Props) {
  return (
    <FloatingPanelPrimitive.Popup
      data-slot="floating-panel-popup"
      className={cn(floatingPanelPopupClassName, className)}
      {...props}
    />
  )
}

function FloatingPanelDragHandle({ className, ...props }: FloatingPanelPrimitive.DragHandle.Props) {
  return (
    <FloatingPanelPrimitive.DragHandle
      data-slot="floating-panel-drag-handle"
      className={cn(floatingPanelDragHandleClassName, className)}
      {...props}
    />
  )
}

function FloatingPanelTitle({ className, ...props }: FloatingPanelPrimitive.Title.Props) {
  return (
    <FloatingPanelPrimitive.Title
      data-slot="floating-panel-title"
      className={cn(floatingPanelTitleClassName, className)}
      {...props}
    />
  )
}

function FloatingPanelDescription({
  className,
  ...props
}: FloatingPanelPrimitive.Description.Props) {
  return (
    <FloatingPanelPrimitive.Description
      data-slot="floating-panel-description"
      className={cn(floatingPanelDescriptionClassName, className)}
      {...props}
    />
  )
}

function FloatingPanelBody({ className, ...props }: FloatingPanelPrimitive.Body.Props) {
  return (
    <FloatingPanelPrimitive.Body
      data-slot="floating-panel-body"
      className={cn(floatingPanelBodyClassName, className)}
      {...props}
    />
  )
}

function FloatingPanelMinimize({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  children,
  ...props
}: FloatingPanelPrimitive.Minimize.Props & ButtonVariants) {
  return (
    <FloatingPanelPrimitive.Minimize
      data-slot="floating-panel-minimize"
      className={cn(buttonVariants({ variant, size }), floatingPanelButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M5 12h14" />
        </SvgIcon>
      )}
    </FloatingPanelPrimitive.Minimize>
  )
}

function FloatingPanelMaximize({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  children,
  ...props
}: FloatingPanelPrimitive.Maximize.Props & ButtonVariants) {
  return (
    <FloatingPanelPrimitive.Maximize
      data-slot="floating-panel-maximize"
      className={cn(
        buttonVariants({ variant, size }),
        floatingPanelButtonClassName,
        floatingPanelMaximizeClassName,
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={floatingPanelMaximizeIconClassName}>
            <rect width="18" height="18" x="3" y="3" rx="2" />
          </SvgIcon>
          <SvgIcon className={floatingPanelRestoreIconClassName}>
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </SvgIcon>
        </>
      )}
    </FloatingPanelPrimitive.Maximize>
  )
}

function FloatingPanelClose({
  className,
  variant = 'ghost',
  size = 'icon-xs',
  children,
  ...props
}: FloatingPanelPrimitive.Close.Props & ButtonVariants) {
  return (
    <FloatingPanelPrimitive.Close
      data-slot="floating-panel-close"
      className={cn(buttonVariants({ variant, size }), floatingPanelButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span className={floatingPanelCloseLabelClassName}>Close</span>
        </>
      )}
    </FloatingPanelPrimitive.Close>
  )
}

function FloatingPanelResizeHandle({
  className,
  children,
  ...props
}: FloatingPanelPrimitive.ResizeHandle.Props) {
  return (
    <FloatingPanelPrimitive.ResizeHandle
      data-slot="floating-panel-resize-handle"
      className={cn(floatingPanelResizeHandleClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={floatingPanelResizeHandleGripClassName}>
          <path d="M21 13 13 21" />
          <path d="M21 19 19 21" />
        </SvgIcon>
      )}
    </FloatingPanelPrimitive.ResizeHandle>
  )
}

export {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
}
