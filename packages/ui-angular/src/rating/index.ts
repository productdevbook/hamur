import type {
  ChangeEventDetails,
  RatingChangeReason,
  RatingLabels,
  RatingPreviewChangeReason,
} from '@hamur/ui-core'
import { RatingClear, RatingItem, RatingRoot, RatingValue } from './parts'

export { RatingClear, RatingItem, RatingRoot, RatingValue }
export type { RatingClearState, RatingItemState, RatingRootState, RatingValueState } from './parts'
export type { RatingLabels }

export type RatingRootChangeEventReason = RatingChangeReason
export type RatingRootChangeEventDetails = ChangeEventDetails<RatingRootChangeEventReason>
export type RatingRootPreviewChangeEventReason = RatingPreviewChangeReason
export type RatingRootPreviewChangeEventDetails =
  ChangeEventDetails<RatingRootPreviewChangeEventReason>

export interface RatingValueChangeEvent {
  value: number | null
  details: RatingRootChangeEventDetails
}

export interface RatingPreviewValueChangeEvent {
  value: number | null
  details: RatingRootPreviewChangeEventDetails
}

/** Every part of the rating, for `imports: [Rating]`. */
export const Rating = [RatingRoot, RatingItem, RatingClear, RatingValue] as const
