'use client'
import type * as React from 'react'
import type { ListDetailBackState as CoreListDetailBackState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * Goes back to the list. Hidden while both panes are shown. Use `render` with
 * `nativeButton={false}` for a link to the list. Renders a `<button>` element.
 */
export const ListDetailBack = listDetailParts.Back as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailBack.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ListDetailBackState extends CoreListDetailBackState {}

export interface ListDetailBackProps extends BaseUIComponentProps<'button', ListDetailBackState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is a link.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ListDetailBack {
  export type State = ListDetailBackState
  export type Props = ListDetailBackProps
}
