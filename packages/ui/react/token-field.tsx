'use client'

import { TokenField as TokenFieldPrimitive } from '@hamur/ui-react/token-field'
import type {
  TokenFieldArrowProps,
  TokenFieldCollectionProps,
  TokenFieldEmptyProps,
  TokenFieldGroupLabelProps,
  TokenFieldGroupProps,
  TokenFieldItemProps,
  TokenFieldListProps,
  TokenFieldPopupProps,
  TokenFieldPortalProps,
  TokenFieldRowProps,
  TokenFieldSeparatorProps,
} from '@hamur/ui-react/token-field'
import {
  tokenFieldArrowClassName,
  tokenFieldEmptyClassName,
  tokenFieldGroupLabelClassName,
  tokenFieldInputClassName,
  tokenFieldItemClassName,
  tokenFieldListClassName,
  tokenFieldPopupClassName,
  tokenFieldPositionerClassName,
  tokenFieldRowClassName,
  tokenFieldSeparatorClassName,
} from '../styles/token-field.ts'
import { cn } from '../styles/utils.ts'

const TokenField = TokenFieldPrimitive.Root

function TokenFieldInput({ className, ...props }: TokenFieldPrimitive.Input.Props) {
  return (
    <TokenFieldPrimitive.Input
      data-slot="token-field-input"
      className={cn(tokenFieldInputClassName, className)}
      {...props}
    />
  )
}

function TokenFieldPortal({ ...props }: TokenFieldPortalProps) {
  return <TokenFieldPrimitive.Portal data-slot="token-field-portal" {...props} />
}

function TokenFieldPositioner({
  className,
  sideOffset = 4,
  ...props
}: TokenFieldPrimitive.Positioner.Props) {
  return (
    <TokenFieldPrimitive.Positioner
      data-slot="token-field-positioner"
      sideOffset={sideOffset}
      className={cn(tokenFieldPositionerClassName, className)}
      {...props}
    />
  )
}

function TokenFieldPopup({ className, ...props }: TokenFieldPopupProps) {
  return (
    <TokenFieldPrimitive.Popup
      data-slot="token-field-popup"
      className={cn(tokenFieldPopupClassName, className)}
      {...props}
    />
  )
}

function TokenFieldArrow({ className, ...props }: TokenFieldArrowProps) {
  return (
    <TokenFieldPrimitive.Arrow
      data-slot="token-field-arrow"
      className={cn(tokenFieldArrowClassName, className)}
      {...props}
    />
  )
}

function TokenFieldList({ className, ...props }: TokenFieldListProps) {
  return (
    <TokenFieldPrimitive.List
      data-slot="token-field-list"
      className={cn(tokenFieldListClassName, className)}
      {...props}
    />
  )
}

function TokenFieldItem({ className, ...props }: TokenFieldItemProps) {
  return (
    <TokenFieldPrimitive.Item
      data-slot="token-field-item"
      className={cn(tokenFieldItemClassName, className)}
      {...props}
    />
  )
}

function TokenFieldEmpty({ className, ...props }: TokenFieldEmptyProps) {
  return (
    <TokenFieldPrimitive.Empty
      data-slot="token-field-empty"
      className={cn(tokenFieldEmptyClassName, className)}
      {...props}
    />
  )
}

function TokenFieldGroup({ className, ...props }: TokenFieldGroupProps) {
  return (
    <TokenFieldPrimitive.Group data-slot="token-field-group" className={cn(className)} {...props} />
  )
}

function TokenFieldGroupLabel({ className, ...props }: TokenFieldGroupLabelProps) {
  return (
    <TokenFieldPrimitive.GroupLabel
      data-slot="token-field-group-label"
      className={cn(tokenFieldGroupLabelClassName, className)}
      {...props}
    />
  )
}

function TokenFieldCollection({ ...props }: TokenFieldCollectionProps) {
  return <TokenFieldPrimitive.Collection {...props} />
}

function TokenFieldRow({ className, ...props }: TokenFieldRowProps) {
  return (
    <TokenFieldPrimitive.Row
      data-slot="token-field-row"
      className={cn(tokenFieldRowClassName, className)}
      {...props}
    />
  )
}

function TokenFieldSeparator({ className, ...props }: TokenFieldSeparatorProps) {
  return (
    <TokenFieldPrimitive.Separator
      data-slot="token-field-separator"
      className={cn(tokenFieldSeparatorClassName, className)}
      {...props}
    />
  )
}

export {
  TokenField,
  TokenFieldArrow,
  TokenFieldCollection,
  TokenFieldEmpty,
  TokenFieldGroup,
  TokenFieldGroupLabel,
  TokenFieldInput,
  TokenFieldItem,
  TokenFieldList,
  TokenFieldPopup,
  TokenFieldPortal,
  TokenFieldPositioner,
  TokenFieldRow,
  TokenFieldSeparator,
}
