'use client'
import type * as React from 'react'
import type { SortableListHandleState as CoreSortableListHandleState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useSortableListItemPart } from '../root/SortableListRoot'

/**
 * The button that picks its Item up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export const SortableListHandle = function SortableListHandle(
  componentProps: SortableListHandle.Props,
) {
  return useSortableListItemPart('handle', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SortableListHandle.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SortableListHandleState extends CoreSortableListHandleState {}

export interface SortableListHandleProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SortableListHandleState> {
  /**
   * Whether the Handle stays focusable while it cannot move its Item.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace SortableListHandle {
  export type State = SortableListHandleState
  export type Props = SortableListHandleProps
}
