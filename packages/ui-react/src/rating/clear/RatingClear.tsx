'use client'
import * as React from 'react'
import { isRatingClearNamed, ratingPrimitive } from '@hamur/ui-dom/rating'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'

const RootContext = instanceContext(ratingPrimitive)

/**
 * Clears the rating. Place it after `Rating.Root`'s stars, outside the group: a Tab stop inside a
 * radio group is skipped by arrow key users.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingClear = React.forwardRef(function RatingClear(
  componentProps: RatingClear.Props,
  forwardedRef: React.ForwardedRef<HTMLButtonElement>,
) {
  const instance = useRootInstance(RootContext, 'Rating')
  const elementRef = React.useRef<HTMLButtonElement>(null)
  // The server render and the hydration read the text the children carry; once mounted, the
  // rendered text counts, so a component child's text is read as well.
  const [renderedText, setRenderedText] = React.useState<string | null>(null)
  useIsoLayoutEffect(() => {
    setRenderedText(elementRef.current?.textContent ?? '')
  })
  const named = isRatingClearNamed({
    label: componentProps['aria-label'],
    labelledBy: componentProps['aria-labelledby'],
    text: renderedText ?? getChildrenText(componentProps.children),
  })
  const ref = useMergedRefs(forwardedRef, elementRef)
  return usePart(instance, 'clear', { ...componentProps, ref, named }, 'button')
})

function getChildrenText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }
  if (Array.isArray(children)) {
    return children.map(getChildrenText).join('')
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return getChildrenText(children.props.children)
  }
  return ''
}

export interface RatingClearState {
  /**
   * Whether there is no rating to clear, or the rating is disabled or read-only.
   */
  disabled: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface RatingClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RatingClearState> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace RatingClear {
  export type State = RatingClearState
  export type Props = RatingClearProps
}
