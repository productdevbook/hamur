'use client'

import type * as React from 'react'
import type { VariantProps } from 'class-variance-authority'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-react/popconfirm'
import {
  popconfirmArrowClassName,
  popconfirmCancelClassName,
  popconfirmConfirmClassName,
  popconfirmDescriptionClassName,
  popconfirmFooterClassName,
  popconfirmHeaderClassName,
  popconfirmPopupClassName,
  popconfirmTitleClassName,
} from '../styles/popconfirm.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../styles/popover.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function Popconfirm({ ...props }: PopconfirmPrimitive.Root.Props) {
  return <PopconfirmPrimitive.Root {...props} />
}

function PopconfirmTrigger({ ...props }: PopconfirmPrimitive.Trigger.Props) {
  return <PopconfirmPrimitive.Trigger data-slot="popconfirm-trigger" {...props} />
}

function PopconfirmPortal({ ...props }: PopconfirmPrimitive.Portal.Props) {
  return <PopconfirmPrimitive.Portal {...props} />
}

function PopconfirmPositioner({
  className,
  align = 'center',
  sideOffset = 8,
  ...props
}: PopconfirmPrimitive.Positioner.Props) {
  return (
    <PopconfirmPrimitive.Positioner
      data-slot="popconfirm-positioner"
      align={align}
      sideOffset={sideOffset}
      className={cn(popoverContentPositionerClassName, className)}
      {...props}
    />
  )
}

function PopconfirmPopup({ className, ...props }: PopconfirmPrimitive.Popup.Props) {
  return (
    <PopconfirmPrimitive.Popup
      data-slot="popconfirm-popup"
      className={cn(popoverContentClassName, popconfirmPopupClassName, className)}
      {...props}
    />
  )
}

function PopconfirmArrow({ className, ...props }: PopconfirmPrimitive.Arrow.Props) {
  return (
    <PopconfirmPrimitive.Arrow
      data-slot="popconfirm-arrow"
      className={cn(popconfirmArrowClassName, className)}
      {...props}
    />
  )
}

function PopconfirmHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="popconfirm-header"
      className={cn(popconfirmHeaderClassName, className)}
      {...props}
    />
  )
}

function PopconfirmTitle({ className, ...props }: PopconfirmPrimitive.Title.Props) {
  return (
    <PopconfirmPrimitive.Title
      data-slot="popconfirm-title"
      className={cn(popconfirmTitleClassName, className)}
      {...props}
    />
  )
}

function PopconfirmDescription({ className, ...props }: PopconfirmPrimitive.Description.Props) {
  return (
    <PopconfirmPrimitive.Description
      data-slot="popconfirm-description"
      className={cn(popconfirmDescriptionClassName, className)}
      {...props}
    />
  )
}

function PopconfirmFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="popconfirm-footer"
      className={cn(popconfirmFooterClassName, className)}
      {...props}
    />
  )
}

function PopconfirmCancel({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: PopconfirmPrimitive.Cancel.Props & ButtonVariants) {
  return (
    <PopconfirmPrimitive.Cancel
      data-slot="popconfirm-cancel"
      className={cn(buttonVariants({ variant, size }), popconfirmCancelClassName, className)}
      {...props}
    />
  )
}

function PopconfirmConfirm({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: PopconfirmPrimitive.Confirm.Props & ButtonVariants) {
  return (
    <PopconfirmPrimitive.Confirm
      data-slot="popconfirm-confirm"
      className={cn(buttonVariants({ variant, size }), popconfirmConfirmClassName, className)}
      {...props}
    />
  )
}

export {
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
}
