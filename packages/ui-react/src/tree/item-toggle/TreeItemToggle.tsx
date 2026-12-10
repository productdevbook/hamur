'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemPart } from '../root/TreeRoot'

/**
 * Opens and closes its item without selecting it. Hidden from assistive technology and not
 * focusable: the item's keys do the same.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemToggle(props: TreeItemToggle.Props & React.RefAttributes<HTMLSpanElement>) {
  return useTreeItemPart('itemToggle', props, 'span')
}

export interface TreeItemToggleState {
  /**
   * Whether the item is open.
   */
  expanded: boolean
  /**
   * Whether the item has no children.
   */
  leaf: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
}

export interface TreeItemToggleProps extends BaseUIComponentProps<'span', TreeItemToggleState> {
  /**
   * Whether to render the toggle for leaves too, to align the rows.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreeItemToggle {
  export type State = TreeItemToggleState
  export type Props = TreeItemToggleProps
}
