'use client'
import * as React from 'react'
import { getRatingValueText } from '@hamur/ui-core'
import { ratingModel, ratingPrimitive } from '@hamur/ui-dom/rating'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'

const RootContext = instanceContext(ratingPrimitive)

/**
 * The shown rating as visual text: "3 out of 5", or what its children function returns ("Good").
 * Hidden from assistive technology, since the stars' names carry the value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingValue = React.forwardRef(function RatingValue(
  componentProps: RatingValue.Props,
  forwardedRef: React.ForwardedRef<HTMLSpanElement>,
) {
  const { children, ...rest } = componentProps
  const instance = useRootInstance(RootContext, 'Rating')
  const model = useSelect(instance, ratingModel)
  return usePart(
    instance,
    'value',
    {
      ...rest,
      ref: forwardedRef,
      children:
        typeof children === 'function'
          ? children(model.value, model.previewValue)
          : (children ?? getRatingValueText(model)),
    },
    'span',
  )
})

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

export interface RatingValueProps extends Omit<
  BaseUIComponentProps<'span', RatingValueState>,
  'children'
> {
  /**
   * The text, or a function of the value and the hover preview (each `null` when there is none).
   * By default, the shown value as `labels.value` ("3 out of 5"), empty for no rating.
   */
  children?:
    | React.ReactNode
    | ((value: number | null, previewValue: number | null) => React.ReactNode)
    | undefined
}

export namespace RatingValue {
  export type State = RatingValueState
  export type Props = RatingValueProps
}
