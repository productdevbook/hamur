'use client'

import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-react/truncated-text'
import {
  truncatedTextTextClassName,
  truncatedTextPortalClassName,
  truncatedTextPositionerClassName,
  truncatedTextPopupClassName,
  truncatedTextArrowClassName,
} from '../styles/truncated-text.ts'
import { cn } from '../styles/utils.ts'

const TruncatedText = TruncatedTextPrimitive.Root

function TruncatedTextText({ className, ...props }: TruncatedTextPrimitive.Text.Props) {
  return (
    <TruncatedTextPrimitive.Text
      data-slot="truncated-text-text"
      className={cn(truncatedTextTextClassName, className)}
      {...props}
    />
  )
}

function TruncatedTextPortal({ className, ...props }: TruncatedTextPrimitive.Portal.Props) {
  return (
    <TruncatedTextPrimitive.Portal
      data-slot="truncated-text-portal"
      className={cn(truncatedTextPortalClassName, className)}
      {...props}
    />
  )
}

function TruncatedTextPositioner({ className, ...props }: TruncatedTextPrimitive.Positioner.Props) {
  return (
    <TruncatedTextPrimitive.Positioner
      data-slot="truncated-text-positioner"
      className={cn(truncatedTextPositionerClassName, className)}
      {...props}
    />
  )
}

function TruncatedTextPopup({ className, ...props }: TruncatedTextPrimitive.Popup.Props) {
  return (
    <TruncatedTextPrimitive.Popup
      data-slot="truncated-text-popup"
      className={cn(truncatedTextPopupClassName, className)}
      {...props}
    />
  )
}

function TruncatedTextArrow({ className, ...props }: TruncatedTextPrimitive.Arrow.Props) {
  return (
    <TruncatedTextPrimitive.Arrow
      data-slot="truncated-text-arrow"
      className={cn(truncatedTextArrowClassName, className)}
      {...props}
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
