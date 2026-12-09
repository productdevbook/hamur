import { ratingDisplayPrimitive, ratingDisplayTags } from '@hamur/ui-dom/rating-display'
import { authorLabels } from '../internals/labels'
import { defineParts } from '../internals/primitive'

const parts = defineParts(ratingDisplayPrimitive, ratingDisplayTags, {
  parts: { root: { options: authorLabels } },
})

/**
 * Shows any rating, such as an average, as an image named "Rated 4.3 out of 5": `<hamur-rating-display>`
 * around `<hamur-rating-display-item>`s. Not focusable and not part of a form.
 */
export const RatingDisplay = { Root: parts.Root, Item: parts.Item }
