'use client'
import type * as React from 'react'
import type { ListDetailListState as CoreListDetailListState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * The list pane. Use `render` for a `<nav>` or a named `<section>`.
 * Renders a `<div>` element.
 */
export const ListDetailList = listDetailParts.List as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailList.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ListDetailListState extends CoreListDetailListState {}

export interface ListDetailListProps extends BaseUIComponentProps<'div', ListDetailListState> {}

export namespace ListDetailList {
  export type State = ListDetailListState
  export type Props = ListDetailListProps
}
