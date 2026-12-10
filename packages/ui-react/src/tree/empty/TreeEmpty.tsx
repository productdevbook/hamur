'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeInstance } from '../root/TreeRoot'

/**
 * Content shown while the tree has no items. Renders nothing otherwise.
 * It has no ARIA role, since only items may sit inside a tree.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeEmpty(props: TreeEmpty.Props & React.RefAttributes<HTMLDivElement>) {
  return usePart(useTreeInstance(), 'empty', props as UsePartProps, 'div')
}

export interface TreeEmptyState {}

export interface TreeEmptyProps extends BaseUIComponentProps<'div', TreeEmptyState> {}

export namespace TreeEmpty {
  export type State = TreeEmptyState
  export type Props = TreeEmptyProps
}
