'use client'

import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-react/meter-group'
import {
  meterGroupClassName,
  meterGroupIndicatorClassName,
  meterGroupItemClassName,
  meterGroupItemLabelClassName,
  meterGroupItemValueClassName,
  meterGroupLabelClassName,
  meterGroupTrackClassName,
  meterGroupValueClassName,
} from '../styles/meter-group.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// One name per part; the root renders only its children, since each Indicator and Item names the
// index of its value.
function MeterGroup({ className, ...props }: MeterGroupPrimitive.Root.Props) {
  return (
    <MeterGroupPrimitive.Root
      data-slot="meter-group"
      className={cn(meterGroupClassName, className)}
      {...props}
    />
  )
}

function MeterGroupLabel({ className, ...props }: MeterGroupPrimitive.Label.Props) {
  return (
    <MeterGroupPrimitive.Label
      data-slot="meter-group-label"
      className={cn(meterGroupLabelClassName, className)}
      {...props}
    />
  )
}

function MeterGroupValue({ className, ...props }: MeterGroupPrimitive.Value.Props) {
  return (
    <MeterGroupPrimitive.Value
      data-slot="meter-group-value"
      className={cn(meterGroupValueClassName, className)}
      {...props}
    />
  )
}

function MeterGroupTrack({ className, ...props }: MeterGroupPrimitive.Track.Props) {
  return (
    <MeterGroupPrimitive.Track
      data-slot="meter-group-track"
      className={cn(meterGroupTrackClassName, className)}
      {...props}
    />
  )
}

function MeterGroupIndicator({ className, ...props }: MeterGroupPrimitive.Indicator.Props) {
  return (
    <MeterGroupPrimitive.Indicator
      data-slot="meter-group-indicator"
      className={cn(meterGroupIndicatorClassName, className)}
      {...props}
    />
  )
}

function MeterGroupItem({ className, ...props }: MeterGroupPrimitive.Item.Props) {
  return (
    <MeterGroupPrimitive.Item
      data-slot="meter-group-item"
      className={cn(meterGroupItemClassName, className)}
      {...props}
    />
  )
}

function MeterGroupItemLabel({ className, ...props }: MeterGroupPrimitive.ItemLabel.Props) {
  return (
    <MeterGroupPrimitive.ItemLabel
      data-slot="meter-group-item-label"
      className={cn(meterGroupItemLabelClassName, className)}
      {...props}
    />
  )
}

function MeterGroupItemValue({ className, ...props }: MeterGroupPrimitive.ItemValue.Props) {
  return (
    <MeterGroupPrimitive.ItemValue
      data-slot="meter-group-item-value"
      className={cn(meterGroupItemValueClassName, className)}
      {...props}
    />
  )
}

export {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
}
