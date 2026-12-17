import { merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getRatingValueText } from '@hamur/ui-core'
import { ratingModel, ratingPrimitive, ratingTags } from '@hamur/ui-dom/rating'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'

/**
 * The shown rating as visual text: "3 out of 5", or what its children function returns ("Good").
 * Hidden from assistive technology, since the stars' names carry the value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingValue(props: RatingValueProps): JSX.Element {
  const instance = useRootInstance(ratingPrimitive, 'Rating')
  const model = useSelect(instance, ratingModel)
  return usePart(
    instance,
    'value',
    merge(omit(props, 'children'), {
      get children() {
        const child = props.children
        // A function without parameters is an accessor of JSX, not a function of the values.
        if (typeof child === 'function' && child.length > 0) {
          return (child as (value: number | null, previewValue: number | null) => JSX.Element)(
            model().value,
            model().previewValue,
          )
        }
        return child === undefined ? getRatingValueText(model()) : child
      },
    }) as never,
    ratingTags.value,
  )
}

export interface RatingValueState {
  /**
   * Whether a hover preview is shown.
   */
  previewing: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface RatingValueProps
  extends
    Omit<PartProps<RatingValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text, or a function of the value and the hover preview (each `null` when there is none).
   * By default, the shown value as `labels.value` ("3 out of 5"), empty for no rating.
   */
  children?:
    | JSX.Element
    | ((value: number | null, previewValue: number | null) => JSX.Element)
    | undefined
}

export namespace RatingValue {
  export type State = RatingValueState
  export type Props = RatingValueProps
}
