import type { RatingDisplayLabels } from '@hamur/ui-core'
import { RatingDisplayItem, RatingDisplayRoot } from './parts'

export { RatingDisplayItem, RatingDisplayRoot }
export type { RatingDisplayItemState, RatingDisplayRootState } from './parts'
export type { RatingDisplayLabels }

/** Every part of the rating display, for `imports: [RatingDisplay]`. */
export const RatingDisplay = [RatingDisplayRoot, RatingDisplayItem] as const
