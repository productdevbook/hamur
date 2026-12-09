import { omit } from 'solid-js'
import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-solid/meter-group'
import type {
  MeterGroupIndicatorProps,
  MeterGroupItemProps,
  MeterGroupLabelProps,
  MeterGroupRootProps,
  MeterGroupTrackProps,
  MeterGroupValueProps,
} from '@hamur/ui-solid/meter-group'
import type { MeterLabelProps, MeterValueProps } from '@hamur/ui-solid/meter'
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
// The root renders only its children, since each Indicator and Item names the index of its value.
// `value` and `index` are passed explicitly (`omit`'s rest type loses them).
function MeterGroup(props: MeterGroupRootProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <MeterGroupPrimitive.Root
      value={props.value}
      data-slot="meter-group"
      class={cn(meterGroupClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupLabel(props: MeterGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <MeterGroupPrimitive.Label
      data-slot="meter-group-label"
      class={cn(meterGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupValue(props: MeterGroupValueProps) {
  const rest = omit(props, 'class')
  return (
    <MeterGroupPrimitive.Value
      data-slot="meter-group-value"
      class={cn(meterGroupValueClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupTrack(props: MeterGroupTrackProps) {
  const rest = omit(props, 'class')
  return (
    <MeterGroupPrimitive.Track
      data-slot="meter-group-track"
      class={cn(meterGroupTrackClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupIndicator(props: MeterGroupIndicatorProps) {
  const rest = omit(props, 'class', 'index')
  return (
    <MeterGroupPrimitive.Indicator
      index={props.index}
      data-slot="meter-group-indicator"
      class={cn(meterGroupIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupItem(props: MeterGroupItemProps) {
  const rest = omit(props, 'class', 'index')
  return (
    <MeterGroupPrimitive.Item
      index={props.index}
      data-slot="meter-group-item"
      class={cn(meterGroupItemClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupItemLabel(props: MeterLabelProps) {
  const rest = omit(props, 'class')
  return (
    <MeterGroupPrimitive.ItemLabel
      data-slot="meter-group-item-label"
      class={cn(meterGroupItemLabelClassName, props.class)}
      {...rest}
    />
  )
}

function MeterGroupItemValue(props: MeterValueProps) {
  const rest = omit(props, 'class')
  return (
    <MeterGroupPrimitive.ItemValue
      data-slot="meter-group-item-value"
      class={cn(meterGroupItemValueClassName, props.class)}
      {...rest}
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
