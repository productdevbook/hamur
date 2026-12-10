import { omit } from 'solid-js'
import { SegmentGroup as SegmentGroupPrimitive } from '@hamur/ui-solid/segment-group'
import type {
  SegmentGroupIndicatorProps,
  SegmentGroupItemProps,
  SegmentGroupRootProps,
} from '@hamur/ui-solid/segment-group'
import {
  segmentGroupClassName,
  segmentGroupIndicatorClassName,
  segmentGroupItemClassName,
} from '../styles/segment-group.ts'
import { cn } from '../styles/utils.ts'

function SegmentGroup(props: SegmentGroupRootProps) {
  const rest = omit(props, 'class')
  return (
    <SegmentGroupPrimitive.Root
      data-slot="segment-group"
      class={cn(segmentGroupClassName, props.class)}
      {...rest}
    />
  )
}

function SegmentGroupIndicator(props: SegmentGroupIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <SegmentGroupPrimitive.Indicator
      data-slot="segment-group-indicator"
      class={cn(segmentGroupIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

function SegmentGroupItem(props: SegmentGroupItemProps) {
  const rest = omit(props, 'class')
  return (
    <SegmentGroupPrimitive.Item
      data-slot="segment-group-item"
      class={cn(segmentGroupItemClassName, props.class)}
      {...rest}
    />
  )
}

export { SegmentGroup, SegmentGroupIndicator, SegmentGroupItem }
