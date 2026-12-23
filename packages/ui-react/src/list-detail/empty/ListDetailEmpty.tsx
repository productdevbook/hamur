'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * What the Detail shows while no item is open.
 * Renders a `<div>` element.
 */
export const ListDetailEmpty = listDetailParts.Empty as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ListDetailEmptyState {}

export interface ListDetailEmptyProps extends BaseUIComponentProps<'div', ListDetailEmptyState> {}

export namespace ListDetailEmpty {
  export type State = ListDetailEmptyState
  export type Props = ListDetailEmptyProps
}
