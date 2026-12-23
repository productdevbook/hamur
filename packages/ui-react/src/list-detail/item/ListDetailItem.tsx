'use client'
import type * as React from 'react'
import type { ListDetailItemState as CoreListDetailItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { listDetailParts } from '../root/ListDetailRoot'

/**
 * Opens an item, with `aria-current` while it is open. Use `render` with `nativeButton={false}`
 * for a router's link. Renders a `<button>` element.
 */
export const ListDetailItem = listDetailParts.Item as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailItem.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ListDetailItemState extends CoreListDetailItemState {}

export interface ListDetailItemProps extends BaseUIComponentProps<'button', ListDetailItemState> {
  /**
   * The item the press opens.
   */
  value: string
  /**
   * Whether the item ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is a link.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ListDetailItem {
  export type State = ListDetailItemState
  export type Props = ListDetailItemProps
}
