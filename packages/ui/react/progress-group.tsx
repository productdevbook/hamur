'use client'

import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-react/progress-group'
import {
  progressGroupClassName,
  progressGroupIndicatorClassName,
  progressGroupItemClassName,
  progressGroupItemLabelClassName,
  progressGroupItemValueClassName,
  progressGroupLabelClassName,
  progressGroupTrackClassName,
  progressGroupValueClassName,
} from '../styles/progress-group.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// One name per part; the root renders only its children, since each Indicator and Item names the
// index of its value.
function ProgressGroup({ className, ...props }: ProgressGroupPrimitive.Root.Props) {
  return (
    <ProgressGroupPrimitive.Root
      data-slot="progress-group"
      className={cn(progressGroupClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupLabel({ className, ...props }: ProgressGroupPrimitive.Label.Props) {
  return (
    <ProgressGroupPrimitive.Label
      data-slot="progress-group-label"
      className={cn(progressGroupLabelClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupValue({ className, ...props }: ProgressGroupPrimitive.Value.Props) {
  return (
    <ProgressGroupPrimitive.Value
      data-slot="progress-group-value"
      className={cn(progressGroupValueClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupTrack({ className, ...props }: ProgressGroupPrimitive.Track.Props) {
  return (
    <ProgressGroupPrimitive.Track
      data-slot="progress-group-track"
      className={cn(progressGroupTrackClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupIndicator({ className, ...props }: ProgressGroupPrimitive.Indicator.Props) {
  return (
    <ProgressGroupPrimitive.Indicator
      data-slot="progress-group-indicator"
      className={cn(progressGroupIndicatorClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupItem({ className, ...props }: ProgressGroupPrimitive.Item.Props) {
  return (
    <ProgressGroupPrimitive.Item
      data-slot="progress-group-item"
      className={cn(progressGroupItemClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupItemLabel({ className, ...props }: ProgressGroupPrimitive.ItemLabel.Props) {
  return (
    <ProgressGroupPrimitive.ItemLabel
      data-slot="progress-group-item-label"
      className={cn(progressGroupItemLabelClassName, className)}
      {...props}
    />
  )
}

function ProgressGroupItemValue({ className, ...props }: ProgressGroupPrimitive.ItemValue.Props) {
  return (
    <ProgressGroupPrimitive.ItemValue
      data-slot="progress-group-item-value"
      className={cn(progressGroupItemValueClassName, className)}
      {...props}
    />
  )
}

export {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
}
