import { createUniqueId, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { compositePrimitive, compositeTags, guessCompositeIndex } from '@hamur/ui-dom/composite'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import { withLiveProps } from '../internals/withProps'
import type { CompositeRootState } from './CompositeRoot'

/**
 * An item of the composite: the one that holds the tab stop has `tabindex="0"`, the others `-1`.
 * Renders a `<div>` element.
 */
export function CompositeItem(props: CompositeItemProps): JSX.Element {
  const instance = useRootInstance(compositePrimitive, 'Composite')
  const key = createUniqueId()
  const guess = untrack(() =>
    props.index === undefined ? guessCompositeIndex(instance, key) : undefined,
  )
  return usePart(
    instance,
    'item',
    withLiveProps(props, {
      key: { value: key, enumerable: true },
      guess: { value: guess, enumerable: true },
      tabIndex: { value: undefined, enumerable: true },
      tabindex: { value: undefined, enumerable: true },
    }),
    compositeTags.item,
  )
}

export interface CompositeItemState extends CompositeRootState {
  /**
   * Whether the item is disabled.
   */
  disabled: boolean
  /**
   * Whether the item remains focusable when disabled.
   */
  focusable: boolean
}

export interface CompositeItemProps
  extends
    PartProps<CompositeItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the item is disabled: it gets `aria-disabled` and stays in the tab order unless
   * `focusableWhenDisabled` is `false`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the item remains focusable when disabled. When `false`, a disabled item is skipped by
   * the keys and typeahead and does not take focus on click.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * The item's position among the items, when it differs from the DOM order.
   */
  index?: number | undefined
  /**
   * The text typeahead matches. Defaults to the item's text content.
   */
  label?: string | undefined
  /**
   * Any value, published with the item through the Root's `onMapChange`. Keep it referentially
   * stable.
   */
  metadata?: unknown
}

export namespace CompositeItem {
  export type State = CompositeItemState
  export type Props = CompositeItemProps
}
