'use client'
import type * as React from 'react'
import { ratingDisplayPrimitive, ratingDisplayTags } from '@hamur/ui-dom/rating-display'
import type { RatingDisplayLabels } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'

export const parts = createParts(ratingDisplayPrimitive, ratingDisplayTags)

/**
 * Shows any rating, such as an average, as an image named "Rated 4.3 out of 5". Not focusable and
 * not part of a form.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingDisplayRoot = function RatingDisplayRoot(props: RatingDisplayRoot.Props) {
  // The label's numbers are formatted in en-US while hydrating when no locale is given.
  const locale = useFormatLocale(props.locale)
  return <parts.Root {...(props as object)} locale={locale} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<RatingDisplayRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface RatingDisplayRootState {}

export interface RatingDisplayRootProps extends BaseUIComponentProps<
  'div',
  RatingDisplayRootState
> {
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
