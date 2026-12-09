'use client'

import { MentionInput as MentionInputPrimitive } from '@hamur/ui-react/mention-input'
import type {
  MentionInputArrowProps,
  MentionInputCollectionProps,
  MentionInputEmptyProps,
  MentionInputGroupLabelProps,
  MentionInputGroupProps,
  MentionInputItemProps,
  MentionInputListProps,
  MentionInputPopupProps,
  MentionInputPortalProps,
  MentionInputRowProps,
  MentionInputSeparatorProps,
} from '@hamur/ui-react/mention-input'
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

// No shadcn item: one name per Base UI part. The app writes the popup as `Portal` > `Positioner` >
// `Popup`, as the headless anatomy has it; the Root renders no element.
const MentionInput = MentionInputPrimitive.Root

function MentionInputInput({ className, ...props }: MentionInputPrimitive.Input.Props) {
  return (
    <MentionInputPrimitive.Input
      data-slot="mention-input-input"
      className={cn(mentionInputInputClassName, className)}
      {...props}
    />
  )
}

function MentionInputPortal({ ...props }: MentionInputPortalProps) {
  return <MentionInputPrimitive.Portal data-slot="mention-input-portal" {...props} />
}

function MentionInputPositioner({
  className,
  sideOffset = 4,
  ...props
}: MentionInputPrimitive.Positioner.Props) {
  return (
    <MentionInputPrimitive.Positioner
      data-slot="mention-input-positioner"
      sideOffset={sideOffset}
      className={cn(mentionInputPositionerClassName, className)}
      {...props}
    />
  )
}

function MentionInputPopup({ className, ...props }: MentionInputPopupProps) {
  return (
    <MentionInputPrimitive.Popup
      data-slot="mention-input-popup"
      className={cn(mentionInputPopupClassName, className)}
      {...props}
    />
  )
}

function MentionInputArrow({ className, ...props }: MentionInputArrowProps) {
  return (
    <MentionInputPrimitive.Arrow
      data-slot="mention-input-arrow"
      className={cn(mentionInputArrowClassName, className)}
      {...props}
    />
  )
}

function MentionInputList({ className, ...props }: MentionInputListProps) {
  return (
    <MentionInputPrimitive.List
      data-slot="mention-input-list"
      className={cn(mentionInputListClassName, className)}
      {...props}
    />
  )
}

function MentionInputItem({ className, ...props }: MentionInputItemProps) {
  return (
    <MentionInputPrimitive.Item
      data-slot="mention-input-item"
      className={cn(mentionInputItemClassName, className)}
      {...props}
    />
  )
}

function MentionInputEmpty({ className, ...props }: MentionInputEmptyProps) {
  return (
    <MentionInputPrimitive.Empty
      data-slot="mention-input-empty"
      className={cn(mentionInputEmptyClassName, className)}
      {...props}
    />
  )
}

function MentionInputGroup({ className, ...props }: MentionInputGroupProps) {
  return (
    <MentionInputPrimitive.Group
      data-slot="mention-input-group"
      className={cn(className)}
      {...props}
    />
  )
}

function MentionInputGroupLabel({ className, ...props }: MentionInputGroupLabelProps) {
  return (
    <MentionInputPrimitive.GroupLabel
      data-slot="mention-input-group-label"
      className={cn(mentionInputGroupLabelClassName, className)}
      {...props}
    />
  )
}

// `MentionInput.Collection` renders no element, so it has no `data-slot`.
function MentionInputCollection({ ...props }: MentionInputCollectionProps) {
  return <MentionInputPrimitive.Collection {...props} />
}

function MentionInputRow({ className, ...props }: MentionInputRowProps) {
  return (
    <MentionInputPrimitive.Row
      data-slot="mention-input-row"
      className={cn(mentionInputRowClassName, className)}
      {...props}
    />
  )
}

function MentionInputSeparator({ className, ...props }: MentionInputSeparatorProps) {
  return (
    <MentionInputPrimitive.Separator
      data-slot="mention-input-separator"
      className={cn(mentionInputSeparatorClassName, className)}
      {...props}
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
