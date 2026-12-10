import { omit } from 'solid-js'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-solid/progress-group'
import type {
  ProgressGroupIndicatorProps,
  ProgressGroupItemProps,
  ProgressGroupLabelProps,
  ProgressGroupRootProps,
  ProgressGroupTrackProps,
  ProgressGroupValueProps,
} from '@hamur/ui-solid/progress-group'
import type { ProgressLabelProps, ProgressValueProps } from '@hamur/ui-solid/progress'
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
// The root renders only its children, since each Indicator and Item names the index of its value.
// `value` and `index` are passed explicitly (`omit`'s rest type loses them).
function ProgressGroup(props: ProgressGroupRootProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <ProgressGroupPrimitive.Root
      value={props.value}
      data-slot="progress-group"
      class={cn(progressGroupClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupLabel(props: ProgressGroupLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressGroupPrimitive.Label
      data-slot="progress-group-label"
      class={cn(progressGroupLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupValue(props: ProgressGroupValueProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressGroupPrimitive.Value
      data-slot="progress-group-value"
      class={cn(progressGroupValueClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupTrack(props: ProgressGroupTrackProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressGroupPrimitive.Track
      data-slot="progress-group-track"
      class={cn(progressGroupTrackClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupIndicator(props: ProgressGroupIndicatorProps) {
  const rest = omit(props, 'class', 'index')
  return (
    <ProgressGroupPrimitive.Indicator
      index={props.index}
      data-slot="progress-group-indicator"
      class={cn(progressGroupIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupItem(props: ProgressGroupItemProps) {
  const rest = omit(props, 'class', 'index')
  return (
    <ProgressGroupPrimitive.Item
      index={props.index}
      data-slot="progress-group-item"
      class={cn(progressGroupItemClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupItemLabel(props: ProgressLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressGroupPrimitive.ItemLabel
      data-slot="progress-group-item-label"
      class={cn(progressGroupItemLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ProgressGroupItemValue(props: ProgressValueProps) {
  const rest = omit(props, 'class')
  return (
    <ProgressGroupPrimitive.ItemValue
      data-slot="progress-group-item-value"
      class={cn(progressGroupItemValueClassName, props.class)}
      {...rest}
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
