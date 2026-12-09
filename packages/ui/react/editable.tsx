'use client'

import type * as React from 'react'
import { Editable as EditablePrimitive } from '@hamur/ui-react/editable'
import type { VariantProps } from 'class-variance-authority'
import {
  editableClassName,
  editableInputClassName,
  editablePreviewClassName,
  editableTriggerClassName,
} from '../styles/editable.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

// No shadcn item: one name per Base UI part (docs/design/log/editable.md, decision 50).
function Editable({ className, ...props }: EditablePrimitive.Root.Props) {
  return (
    <EditablePrimitive.Root
      data-slot="editable"
      className={cn(editableClassName, className)}
      {...props}
    />
  )
}

function EditablePreview({ className, ...props }: EditablePrimitive.Preview.Props) {
  return (
    <EditablePrimitive.Preview
      data-slot="editable-preview"
      className={cn(editablePreviewClassName, className)}
      {...props}
    />
  )
}

function EditableInput({ className, ...props }: EditablePrimitive.Input.Props) {
  return (
    <EditablePrimitive.Input
      data-slot="editable-input"
      className={cn(editableInputClassName, className)}
      {...props}
    />
  )
}

function EditableEditTrigger({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: EditablePrimitive.EditTrigger.Props & ButtonVariants) {
  return (
    <EditablePrimitive.EditTrigger
      data-slot="editable-edit-trigger"
      className={cn(buttonVariants({ variant, size }), editableTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
          <path d="m15 5 4 4" />
        </SvgIcon>
      )}
    </EditablePrimitive.EditTrigger>
  )
}

function EditableSubmitTrigger({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: EditablePrimitive.SubmitTrigger.Props & ButtonVariants) {
  return (
    <EditablePrimitive.SubmitTrigger
      data-slot="editable-submit-trigger"
      className={cn(buttonVariants({ variant, size }), editableTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M20 6 9 17l-5-5" />
        </SvgIcon>
      )}
    </EditablePrimitive.SubmitTrigger>
  )
}

function EditableCancelTrigger({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: EditablePrimitive.CancelTrigger.Props & ButtonVariants) {
  return (
    <EditablePrimitive.CancelTrigger
      data-slot="editable-cancel-trigger"
      className={cn(buttonVariants({ variant, size }), editableTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </EditablePrimitive.CancelTrigger>
  )
}

export {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
}
