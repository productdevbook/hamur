import { createEffect, createMemo, createSignal, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isRatingClearNamed, ratingPrimitive } from '@hamur/ui-dom/rating'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'

/**
 * Clears the rating. Place it after `Rating.Root`'s stars, outside the group: a Tab stop inside a
 * radio group is skipped by arrow key users.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingClear(props: RatingClearProps): JSX.Element {
  const instance = useRootInstance(ratingPrimitive, 'Rating')
  const children = createMemo(() => props.children)
  let element: HTMLElement | null = null
  // Children that are not a string or a number (a getter of text, nodes) are read from the DOM:
  // text in the button names it, an icon keeps `labels.clear`. The server and the hydration keep
  // `labels.clear`.
  const [rendered, setRendered] = createSignal('')
  createEffect(children, () => {
    setRendered(element?.textContent ?? '')
  })
  const text = () => {
    const child = children()
    return typeof child === 'string' || typeof child === 'number' ? String(child) : rendered()
  }
  return usePart(
    instance,
    'clear',
    merge(omit(props, 'children'), {
      get children() {
        return children()
      },
      get named() {
        return isRatingClearNamed({
          label: props['aria-label'],
          labelledBy: props['aria-labelledby'],
          text: text(),
        })
      },
      get ref() {
        return [
          props.ref,
          (target: HTMLElement) => {
            element = target
          },
        ]
      },
    }) as never,
    'button',
  )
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
  extends
    PartProps<RatingClearState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace RatingClear {
  export type State = RatingClearState
  export type Props = RatingClearProps
}
