import { omit } from 'solid-js'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-solid/mention-input'
import type {
  MentionInputArrowProps,
  MentionInputCollectionProps,
  MentionInputEmptyProps,
  MentionInputGroupLabelProps,
  MentionInputGroupProps,
  MentionInputInputProps,
  MentionInputItemProps,
  MentionInputListProps,
  MentionInputPopupProps,
  MentionInputPortalProps,
  MentionInputPositionerProps,
  MentionInputRowProps,
  MentionInputSeparatorProps,
} from '@hamur/ui-solid/mention-input'
import {
  mentionInputArrowClassName,
  mentionInputEmptyClassName,
  mentionInputGroupLabelClassName,
  mentionInputInputClassName,
  mentionInputItemClassName,
  mentionInputListClassName,
  mentionInputPopupClassName,
  mentionInputPositionerClassName,
  mentionInputRowClassName,
  mentionInputSeparatorClassName,
} from '../styles/mention-input.ts'
import { cn } from '../styles/utils.ts'

const MentionInput = MentionInputPrimitive.Root

function MentionInputInput(props: MentionInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Input
      data-slot="mention-input-input"
      class={cn(mentionInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputPortal(props: MentionInputPortalProps) {
  return <MentionInputPrimitive.Portal data-slot="mention-input-portal" {...props} />
}

function MentionInputPositioner(props: MentionInputPositionerProps) {
  const rest = omit(props, 'class', 'sideOffset')
  return (
    <MentionInputPrimitive.Positioner
      data-slot="mention-input-positioner"
      sideOffset={props.sideOffset ?? 4}
      class={cn(mentionInputPositionerClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputPopup(props: MentionInputPopupProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Popup
      data-slot="mention-input-popup"
      class={cn(mentionInputPopupClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputArrow(props: MentionInputArrowProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Arrow
      data-slot="mention-input-arrow"
      class={cn(mentionInputArrowClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputList(props: MentionInputListProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.List
      data-slot="mention-input-list"
      class={cn(mentionInputListClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputItem(props: MentionInputItemProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Item
      data-slot="mention-input-item"
      class={cn(mentionInputItemClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputEmpty(props: MentionInputEmptyProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Empty
      data-slot="mention-input-empty"
      class={cn(mentionInputEmptyClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputGroup(props: MentionInputGroupProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Group
      data-slot="mention-input-group"
      class={cn(props.class)}
      {...rest}
    />
  )
}

function MentionInputGroupLabel(props: MentionInputGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.GroupLabel
      data-slot="mention-input-group-label"
      class={cn(mentionInputGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

// `MentionInput.Collection` renders no element, so it has no `data-slot`.
function MentionInputCollection(props: MentionInputCollectionProps) {
  return <MentionInputPrimitive.Collection {...props} />
}

function MentionInputRow(props: MentionInputRowProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Row
      data-slot="mention-input-row"
      class={cn(mentionInputRowClassName, props.class)}
      {...rest}
    />
  )
}

function MentionInputSeparator(props: MentionInputSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <MentionInputPrimitive.Separator
      data-slot="mention-input-separator"
      class={cn(mentionInputSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

export {
  MentionInput,
  MentionInputArrow,
  MentionInputCollection,
  MentionInputEmpty,
  MentionInputGroup,
  MentionInputGroupLabel,
  MentionInputInput,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
  MentionInputRow,
  MentionInputSeparator,
}
