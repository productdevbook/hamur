import type {
  SegmentGroupChangeEventDetails,
  SegmentGroupChangeEventReason,
  SegmentGroupOrientation,
} from '@hamur/ui-core'
import { SegmentGroupItem } from './item'
import { SegmentGroupIndicator, SegmentGroupRoot } from './parts'

export { SegmentGroupIndicator, SegmentGroupItem, SegmentGroupRoot }
export type { SegmentGroupItemState } from './item'
export type { SegmentGroupRootState } from './parts'
export type { SegmentGroupIndicatorState } from './segmentGroupParts'
export type { SegmentGroupOrientation }

export type SegmentGroupRootChangeEventReason = SegmentGroupChangeEventReason
export type SegmentGroupRootChangeEventDetails = SegmentGroupChangeEventDetails

/** `valueChange`: the checked segment changes. */
export interface SegmentGroupValueChangeEvent {
  value: any
  details: SegmentGroupRootChangeEventDetails
}

/** Every part of the segment group, for `imports: [SegmentGroup]`. */
export const SegmentGroup = [SegmentGroupRoot, SegmentGroupItem, SegmentGroupIndicator] as const
