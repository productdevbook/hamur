'use client'
import type * as React from 'react'
import type { ListDetailDetailState as CoreListDetailDetailState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * The detail pane, named by its Title when `render` makes it a landmark. Keep it in the page
 * while no item is open. Renders a `<div>` element.
 */
export const ListDetailDetail =
  listDetailParts.Detail as unknown as React.ForwardRefExoticComponent<
    Omit<ListDetailDetail.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ListDetailDetailState extends CoreListDetailDetailState {}

export interface ListDetailDetailProps extends BaseUIComponentProps<'div', ListDetailDetailState> {}

export namespace ListDetailDetail {
  export type State = ListDetailDetailState
  export type Props = ListDetailDetailProps
}
