import type { RatingDisplayLabels, RatingFill } from '@hamur/ui-core'
import { ratingDisplayPrimitive, ratingDisplayTags } from '@hamur/ui-dom/rating-display'
import { createBareParts } from '../primitive'
import type { RootCapability } from '../primitive'
import { useFormatLocale } from '../server'

export interface RatingDisplayRootState {}
export interface RatingDisplayItemState {
  /** How much of the star the value fills. */
  fill: RatingFill
}

export type RatingDisplayRootLabels = RatingDisplayLabels

export const RatingDisplayItemDataAttributes = { fill: 'data-fill' } as const
export const RatingDisplayItemCssVariables = { ratingItemFill: '--rating-item-fill' } as const

/** The label's numbers are formatted in en-US while hydrating when no locale is given. */
const ratingDisplayRoot: RootCapability = {
  // The primitive's internal props, which name the image in place of its label.
  props: { ariaLabel: String, ariaLabelledby: String },
  before(props) {
    const locale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    return () => ({ locale: locale.value })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

const parts = createBareParts(ratingDisplayPrimitive, ratingDisplayTags, ratingDisplayRoot)

/**
 * Shows any rating, such as an average, as an image named "Rated 4.3 out of 5". Not focusable and
 * not part of a form. Renders a `<div>` element.
 */
export const RatingDisplayRoot = parts.Root

/**
 * One star of the display, presentational: its fill from the value, and `--rating-item-fill`.
 * Renders a `<span>` element.
 */
export const RatingDisplayItem = parts.Item

export const RatingDisplay = {
  Root: RatingDisplayRoot,
  Item: RatingDisplayItem,
}
