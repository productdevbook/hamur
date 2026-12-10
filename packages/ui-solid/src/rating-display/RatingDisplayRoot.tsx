import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ratingDisplayPrimitive, ratingDisplayTags } from '@hamur/ui-dom/rating-display'
import type { RatingDisplayLabels } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'

export const parts = createParts(ratingDisplayPrimitive, ratingDisplayTags, undefined, (props) => {
  // The label's numbers are formatted in en-US while hydrating when no locale is given.
  const locale = useFormatLocale(() => props.locale)
  return () => ({ locale: locale() })
})

/**
 * Shows any rating, such as an average, as an image named "Rated 4.3 out of 5". Not focusable and
 * not part of a form.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingDisplayRoot(props: RatingDisplayRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RatingDisplayRootState {}

export interface RatingDisplayRootProps
  extends
    PartProps<RatingDisplayRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The rating to show: any number, clamped to 0..`max`.
   */
  value: number
  /**
   * The number of stars.
   * @default 5
   */
  max?: number | undefined
  /**
   * The texts, in English by default. `{value}` and `{max}` are replaced, formatted with
   * `locale`.
   */
  labels?: Partial<RatingDisplayLabels> | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the numbers of the name.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
}

export namespace RatingDisplayRoot {
  export type State = RatingDisplayRootState
  export type Props = RatingDisplayRootProps
  export type Labels = RatingDisplayLabels
}
