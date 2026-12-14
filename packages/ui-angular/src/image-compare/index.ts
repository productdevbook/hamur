import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
  ImageCompareRoot,
} from './parts'

export {
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
  ImageCompareRoot,
}
export type {
  ImageCompareAfterState,
  ImageCompareBeforeState,
  ImageCompareDividerState,
  ImageCompareHandleState,
  ImageCompareRootState,
} from './parts'

export interface ImageCompareCommitEventDetails {
  reason: string
  event: Event
}

export interface ImageCompareValueChangeEvent {
  value: number
  details: ChangeEventDetails
}

export interface ImageCompareValueCommittedEvent {
  value: number
  details: ImageCompareCommitEventDetails
}

/** Every part of the comparison, for `imports: [ImageCompare]`. */
export const ImageCompare = [
  ImageCompareRoot,
  ImageCompareBefore,
  ImageCompareAfter,
  ImageCompareDivider,
  ImageCompareHandle,
] as const
