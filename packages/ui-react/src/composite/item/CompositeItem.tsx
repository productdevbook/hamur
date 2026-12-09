'use client'
import * as React from 'react'
import { compositePrimitive, compositeTags, guessCompositeIndex } from '@hamur/ui-dom/composite'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { CompositeRootState } from '../root/CompositeRoot'

const Context = instanceContext(compositePrimitive)

/**
 * An item of the composite: the one that holds the tab stop has `tabindex="0"`, the others `-1`.
 * Renders a `<div>` element.
 */
export function CompositeItem(
  props: CompositeItem.Props & { ref?: React.Ref<HTMLDivElement> | undefined },
): React.JSX.Element | null {
  const instance = useRootInstance(Context, 'Composite')
  const partKey = React.useId()
  const guess = props.index === undefined ? guessCompositeIndex(instance, partKey) : undefined
  return usePart(instance, 'item', { ...props, partKey, guess }, compositeTags.item)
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

export interface CompositeItemProps extends BaseUIComponentProps<'div', CompositeItemState> {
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
