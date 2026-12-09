'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * Content shown while the tree has no items, or the Input's text matches none.
 * Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectEmpty = function TreeSelectEmpty(componentProps: TreeSelectEmpty.Props) {
  return usePart(useTreeSelectInstance(), 'empty', componentProps as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TreeSelectEmptyState {}

export interface TreeSelectEmptyProps extends BaseUIComponentProps<'div', TreeSelectEmptyState> {}

export namespace TreeSelectEmpty {
  export type State = TreeSelectEmptyState
  export type Props = TreeSelectEmptyProps
}
