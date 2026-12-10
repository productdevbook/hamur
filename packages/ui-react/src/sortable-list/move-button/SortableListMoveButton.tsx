'use client'
import type * as React from 'react'
import type {
  SortableListMoveButtonState as CoreSortableListMoveButtonState,
  SortableListMoveTarget,
} from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useSortableListItemPart } from '../root/SortableListRoot'

/**
 * A button that moves its Item one place, or to the start or the end. While the move does not
 * apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export const SortableListMoveButton = function SortableListMoveButton(
  componentProps: SortableListMoveButton.Props,
) {
  return useSortableListItemPart('moveButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SortableListMoveButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SortableListMoveButtonState extends CoreSortableListMoveButtonState {}

export interface SortableListMoveButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SortableListMoveButtonState> {
  /**
   * Where the button moves its Item: one place back or forward, or to the start or the end.
   */
  to: SortableListMoveTarget
  /**
   * Whether the button stays focusable while its move does not apply.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace SortableListMoveButton {
  export type State = SortableListMoveButtonState
  export type Props = SortableListMoveButtonProps
}
