'use client'

import { SegmentGroup as SegmentGroupPrimitive } from '@hamur/ui-react/segment-group'
import {
  segmentGroupClassName,
  segmentGroupIndicatorClassName,
  segmentGroupItemClassName,
} from '../styles/segment-group.ts'
import { cn } from '../styles/utils.ts'

function SegmentGroup({ className, ...props }: SegmentGroupPrimitive.Root.Props) {
  return (
    <SegmentGroupPrimitive.Root
      data-slot="segment-group"
      className={cn(segmentGroupClassName, className)}
      {...props}
    />
  )
}

function SegmentGroupIndicator({ className, ...props }: SegmentGroupPrimitive.Indicator.Props) {
  return (
    <SegmentGroupPrimitive.Indicator
      data-slot="segment-group-indicator"
      className={cn(segmentGroupIndicatorClassName, className)}
      {...props}
    />
  )
}

function SegmentGroupItem({ className, ...props }: SegmentGroupPrimitive.Item.Props) {
  return (
    <SegmentGroupPrimitive.Item
      data-slot="segment-group-item"
      className={cn(segmentGroupItemClassName, className)}
      {...props}
    />
  )
}

export { SegmentGroup, SegmentGroupIndicator, SegmentGroupItem }
