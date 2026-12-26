import { omit } from 'solid-js'
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-solid/truncated-text'
import type {
  TruncatedTextRootProps,
  TruncatedTextTextProps,
  TruncatedTextPortalProps,
  TruncatedTextPositionerProps,
  TruncatedTextPopupProps,
  TruncatedTextArrowProps,
} from '@hamur/ui-solid/truncated-text'
import {
  truncatedTextTextClassName,
  truncatedTextPortalClassName,
  truncatedTextPositionerClassName,
  truncatedTextPopupClassName,
  truncatedTextArrowClassName,
} from '../styles/truncated-text.ts'
import { cn } from '../styles/utils.ts'

const TruncatedText = TruncatedTextPrimitive.Root

function TruncatedTextText(props: TruncatedTextTextProps) {
  const rest = omit(props, 'class')
  return (
    <TruncatedTextPrimitive.Text
      data-slot="truncated-text-text"
      class={cn(truncatedTextTextClassName, props.class)}
      {...rest}
    />
  )
}

function TruncatedTextPortal(props: TruncatedTextPortalProps) {
  const rest = omit(props, 'class')
  return (
    <TruncatedTextPrimitive.Portal
      data-slot="truncated-text-portal"
      class={cn(truncatedTextPortalClassName, props.class)}
      {...rest}
    />
  )
}

function TruncatedTextPositioner(props: TruncatedTextPositionerProps) {
  const rest = omit(props, 'class')
  return (
    <TruncatedTextPrimitive.Positioner
      data-slot="truncated-text-positioner"
      class={cn(truncatedTextPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TruncatedTextPopup(props: TruncatedTextPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TruncatedTextPrimitive.Popup
      data-slot="truncated-text-popup"
      class={cn(truncatedTextPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TruncatedTextArrow(props: TruncatedTextArrowProps) {
  const rest = omit(props, 'class')
  return (
    <TruncatedTextPrimitive.Arrow
      data-slot="truncated-text-arrow"
      class={cn(truncatedTextArrowClassName, props.class)}
      {...rest}
    />
  )
}

export {
  TruncatedText,
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextText,
}
