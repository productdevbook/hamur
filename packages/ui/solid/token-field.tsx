import { omit } from 'solid-js'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-solid/token-field'
import type {
  TokenFieldArrowProps,
  TokenFieldCollectionProps,
  TokenFieldEmptyProps,
  TokenFieldGroupLabelProps,
  TokenFieldGroupProps,
  TokenFieldInputProps,
  TokenFieldItemProps,
  TokenFieldListProps,
  TokenFieldPopupProps,
  TokenFieldPortalProps,
  TokenFieldPositionerProps,
  TokenFieldRowProps,
  TokenFieldSeparatorProps,
} from '@hamur/ui-solid/token-field'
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

function TokenFieldInput(props: TokenFieldInputProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Input
      data-slot="token-field-input"
      class={cn(tokenFieldInputClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldPortal(props: TokenFieldPortalProps) {
  return <TokenFieldPrimitive.Portal data-slot="token-field-portal" {...props} />
}

function TokenFieldPositioner(props: TokenFieldPositionerProps) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <TokenFieldPrimitive.Positioner
      data-slot="token-field-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(tokenFieldPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldPopup(props: TokenFieldPopupProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Popup
      data-slot="token-field-popup"
      class={cn(tokenFieldPopupClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldArrow(props: TokenFieldArrowProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Arrow
      data-slot="token-field-arrow"
      class={cn(tokenFieldArrowClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldList(props: TokenFieldListProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.List
      data-slot="token-field-list"
      class={cn(tokenFieldListClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldItem(props: TokenFieldItemProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Item
      data-slot="token-field-item"
      class={cn(tokenFieldItemClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldEmpty(props: TokenFieldEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Empty
      data-slot="token-field-empty"
      class={cn(tokenFieldEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldGroup(props: TokenFieldGroupProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Group data-slot="token-field-group" class={cn(props.class)} {...rest} />
  )
}

function TokenFieldGroupLabel(props: TokenFieldGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.GroupLabel
      data-slot="token-field-group-label"
      class={cn(tokenFieldGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldCollection(props: TokenFieldCollectionProps) {
  return <TokenFieldPrimitive.Collection {...props} />
}

function TokenFieldRow(props: TokenFieldRowProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Row
      data-slot="token-field-row"
      class={cn(tokenFieldRowClassName, props.class)}
      {...rest}
    />
  )
}

function TokenFieldSeparator(props: TokenFieldSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <TokenFieldPrimitive.Separator
      data-slot="token-field-separator"
      class={cn(tokenFieldSeparatorClassName, props.class)}
      {...rest}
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
