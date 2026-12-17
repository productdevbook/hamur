import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import type { VariantProps } from 'class-variance-authority'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-solid/popconfirm'
import type {
  PopconfirmArrowProps,
  PopconfirmCancelProps,
  PopconfirmConfirmProps,
  PopconfirmDescriptionProps,
  PopconfirmPopupProps,
  PopconfirmPortalProps,
  PopconfirmPositionerProps,
  PopconfirmRootProps,
  PopconfirmTitleProps,
  PopconfirmTriggerProps,
} from '@hamur/ui-solid/popconfirm'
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

function Popconfirm(props: PopconfirmRootProps) {
  return <PopconfirmPrimitive.Root {...props} />
}

function PopconfirmTrigger(props: PopconfirmTriggerProps) {
  return <PopconfirmPrimitive.Trigger data-slot="popconfirm-trigger" {...props} />
}

function PopconfirmPortal(props: PopconfirmPortalProps) {
  return <PopconfirmPrimitive.Portal {...props} />
}

function PopconfirmPositioner(props: PopconfirmPositionerProps) {
  const rest = omit(props, 'class', 'align', 'sideOffset')
  return (
    <PopconfirmPrimitive.Positioner
      data-slot="popconfirm-positioner"
      align={props.align ?? 'center'}
      sideOffset={props.sideOffset ?? 8}
      class={cn(popoverContentPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmPopup(props: PopconfirmPopupProps) {
  const rest = omit(props, 'class')
  return (
    <PopconfirmPrimitive.Popup
      data-slot="popconfirm-popup"
      class={cn(popoverContentClassName, popconfirmPopupClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmArrow(props: PopconfirmArrowProps) {
  const rest = omit(props, 'class')
  return (
    <PopconfirmPrimitive.Arrow
      data-slot="popconfirm-arrow"
      class={cn(popconfirmArrowClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="popconfirm-header"
      class={cn(popconfirmHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmTitle(props: PopconfirmTitleProps) {
  const rest = omit(props, 'class')
  return (
    <PopconfirmPrimitive.Title
      data-slot="popconfirm-title"
      class={cn(popconfirmTitleClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmDescription(props: PopconfirmDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <PopconfirmPrimitive.Description
      data-slot="popconfirm-description"
      class={cn(popconfirmDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="popconfirm-footer"
      class={cn(popconfirmFooterClassName, props.class)}
      {...rest}
    />
  )
}

function PopconfirmCancel(props: PopconfirmCancelProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <PopconfirmPrimitive.Cancel
      data-slot="popconfirm-cancel"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        popconfirmCancelClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function PopconfirmConfirm(props: PopconfirmConfirmProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <PopconfirmPrimitive.Confirm
      data-slot="popconfirm-confirm"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        popconfirmConfirmClassName,
        props.class,
      )}
      {...rest}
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
