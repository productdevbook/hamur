'use client'

import type * as React from 'react'
import { Cascader as CascaderPrimitive } from '@hamur/ui-react/cascader'
import type { VariantProps } from 'class-variance-authority'
import {
  cascaderArrowClassName,
  cascaderBackdropClassName,
  cascaderClearClassName,
  cascaderColumnClassName,
  cascaderColumnsClassName,
  cascaderEmptyClassName,
  cascaderIconClassName,
  cascaderInputClassName,
  cascaderItemClassName,
  cascaderItemIconClassName,
  cascaderItemIndicatorCheckClassName,
  cascaderItemIndicatorClassName,
  cascaderItemIndicatorMixedClassName,
  cascaderItemTextClassName,
  cascaderLabelClassName,
  cascaderPopupClassName,
  cascaderPositionerClassName,
  cascaderStatusClassName,
  cascaderTriggerClassName,
  cascaderValueClassName,
} from '../styles/cascader.ts'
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

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes the popup as
// `Portal` > `Positioner` > `Popup`, as the headless anatomy has it, or the Columns alone inline.
const Cascader = CascaderPrimitive.Root

function CascaderLabel({ className, ...props }: CascaderPrimitive.Label.Props) {
  return (
    <CascaderPrimitive.Label
      data-slot="cascader-label"
      className={cn(cascaderLabelClassName, className)}
      {...props}
    />
  )
}

/** `select`'s trigger: its content, then the chevron as the Base UI icon. */
function CascaderTrigger({
  className,
  size = 'default',
  children,
  ...props
}: CascaderPrimitive.Trigger.Props & { size?: 'sm' | 'default' }) {
  return (
    <CascaderPrimitive.Trigger
      data-slot="cascader-trigger"
      data-size={size}
      className={cn(cascaderTriggerClassName, className)}
      {...props}
    >
      {children}
      <CascaderIcon />
    </CascaderPrimitive.Trigger>
  )
}

function CascaderValue({ className, ...props }: CascaderPrimitive.Value.Props) {
  return (
    <CascaderPrimitive.Value
      data-slot="cascader-value"
      className={cn(cascaderValueClassName, className)}
      {...props}
    />
  )
}

function CascaderIcon({ className, children, ...props }: CascaderPrimitive.Icon.Props) {
  return (
    <CascaderPrimitive.Icon
      data-slot="cascader-icon"
      className={cn(cascaderIconClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
      )}
    </CascaderPrimitive.Icon>
  )
}

/** A ghost icon button with lucide's X, named "Clear" as Base UI names it without content. */
function CascaderClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: CascaderPrimitive.Clear.Props & ButtonVariants) {
  return (
    <CascaderPrimitive.Clear
      data-slot="cascader-clear"
      aria-label={children == null ? 'Clear' : undefined}
      className={cn(buttonVariants({ variant, size }), cascaderClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </CascaderPrimitive.Clear>
  )
}

function CascaderPortal({ ...props }: CascaderPrimitive.Portal.Props) {
  return <CascaderPrimitive.Portal data-slot="cascader-portal" {...props} />
}

function CascaderBackdrop({ className, ...props }: CascaderPrimitive.Backdrop.Props) {
  return (
    <CascaderPrimitive.Backdrop
      data-slot="cascader-backdrop"
      className={cn(cascaderBackdropClassName, className)}
      {...props}
    />
  )
}

function CascaderPositioner({
  className,
  sideOffset = 4,
  ...props
}: CascaderPrimitive.Positioner.Props) {
  return (
    <CascaderPrimitive.Positioner
      data-slot="cascader-positioner"
      sideOffset={sideOffset}
      className={cn(cascaderPositionerClassName, className)}
      {...props}
    />
  )
}

function CascaderPopup({ className, ...props }: CascaderPrimitive.Popup.Props) {
  return (
    <CascaderPrimitive.Popup
      data-slot="cascader-popup"
      className={cn(cascaderPopupClassName, className)}
      {...props}
    />
  )
}

function CascaderArrow({ className, ...props }: CascaderPrimitive.Arrow.Props) {
  return (
    <CascaderPrimitive.Arrow
      data-slot="cascader-arrow"
      className={cn(cascaderArrowClassName, className)}
      {...props}
    />
  )
}

function CascaderInput({ className, ...props }: CascaderPrimitive.Input.Props) {
  return (
    <CascaderPrimitive.Input
      data-slot="cascader-input"
      className={cn(cascaderInputClassName, className)}
      {...props}
    />
  )
}

function CascaderColumns({ className, ...props }: CascaderPrimitive.Columns.Props) {
  return (
    <CascaderPrimitive.Columns
      data-slot="cascader-columns"
      className={cn(cascaderColumnsClassName, className)}
      {...props}
    />
  )
}

function CascaderColumn({ className, ...props }: CascaderPrimitive.Column.Props) {
  return (
    <CascaderPrimitive.Column
      data-slot="cascader-column"
      className={cn(cascaderColumnClassName, className)}
      {...props}
    />
  )
}

function CascaderItem({ className, ...props }: CascaderPrimitive.Item.Props) {
  return (
    <CascaderPrimitive.Item
      data-slot="cascader-item"
      className={cn(cascaderItemClassName, className)}
      {...props}
    />
  )
}

function CascaderItemText({ className, ...props }: CascaderPrimitive.ItemText.Props) {
  return (
    <CascaderPrimitive.ItemText
      data-slot="cascader-item-text"
      className={cn(cascaderItemTextClassName, className)}
      {...props}
    />
  )
}

/** lucide's Check while selected or checked, its Minus while mixed. */
function CascaderItemIndicator({
  className,
  children,
  ...props
}: CascaderPrimitive.ItemIndicator.Props) {
  return (
    <CascaderPrimitive.ItemIndicator
      data-slot="cascader-item-indicator"
      className={cn(cascaderItemIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={cascaderItemIndicatorCheckClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={cascaderItemIndicatorMixedClassName}>
            <path d="M5 12h14" />
          </SvgIcon>
        </>
      )}
    </CascaderPrimitive.ItemIndicator>
  )
}

/** A parent's lucide Chevron Right; Base UI renders it for parents only. */
function CascaderItemIcon({ className, children, ...props }: CascaderPrimitive.ItemIcon.Props) {
  return (
    <CascaderPrimitive.ItemIcon
      data-slot="cascader-item-icon"
      className={cn(cascaderItemIconClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m9 18 6-6-6-6" />
        </SvgIcon>
      )}
    </CascaderPrimitive.ItemIcon>
  )
}

function CascaderEmpty({ className, ...props }: CascaderPrimitive.Empty.Props) {
  return (
    <CascaderPrimitive.Empty
      data-slot="cascader-empty"
      className={cn(cascaderEmptyClassName, className)}
      {...props}
    />
  )
}

function CascaderStatus({ className, ...props }: CascaderPrimitive.Status.Props) {
  return (
    <CascaderPrimitive.Status
      data-slot="cascader-status"
      className={cn(cascaderStatusClassName, className)}
      {...props}
    />
  )
}

export {
  Cascader,
  CascaderArrow,
  CascaderBackdrop,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderEmpty,
  CascaderIcon,
  CascaderInput,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderStatus,
  CascaderTrigger,
  CascaderValue,
}
