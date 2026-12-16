'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridCellPart } from '../root/TreegridRoot'

/**
 * Expands and collapses its row without selecting it. Hidden from assistive technology and not
 * focusable: the row's keys do the same. Renders nothing on a leaf unless `keepMounted`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowToggle(
  componentProps: TreegridRowToggle.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useTreegridCellPart('rowToggle', 'RowToggle', componentProps, 'span')
}

export interface TreegridRowToggleState {
  /**
   * Whether the row is expanded.
   */
  expanded: boolean
  /**
   * Whether the row has no children.
   */
  leaf: boolean
  /**
   * Whether the row's children are loading.
   */
  loading: boolean
}

export interface TreegridRowToggleProps extends BaseUIComponentProps<
  'span',
  TreegridRowToggleState
> {
  /**
   * Whether to render the toggle on leaf rows too, to align them.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreegridRowToggle {
  export type State = TreegridRowToggleState
  export type Props = TreegridRowToggleProps
}
