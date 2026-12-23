'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * The heading of the detail, which has the focus when a stacked detail is shown.
 * Renders an `<h2>` element.
 */
export const ListDetailTitle = listDetailParts.Title as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface ListDetailTitleState {}

export interface ListDetailTitleProps extends BaseUIComponentProps<'h2', ListDetailTitleState> {}

export namespace ListDetailTitle {
  export type State = ListDetailTitleState
  export type Props = ListDetailTitleProps
}
