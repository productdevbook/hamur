'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * A polite status region for the filter's result, such as the number of matches.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectStatus = function TreeSelectStatus(componentProps: TreeSelectStatus.Props) {
  return usePart(useTreeSelectInstance(), 'status', componentProps as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TreeSelectStatusState {}

export interface TreeSelectStatusProps extends BaseUIComponentProps<'div', TreeSelectStatusState> {}

export namespace TreeSelectStatus {
  export type State = TreeSelectStatusState
  export type Props = TreeSelectStatusProps
}
