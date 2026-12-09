'use client'
import * as React from 'react'
import type { TransferListDropPosition, TransferListSide } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ListboxItemState } from '../../listbox/item/ListboxItem'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'
import { useTransferListListInstance } from '../list/TransferListList'

/** The value of the enclosing Item, for its ItemIndicator. */
export const TransferListItemContext = React.createContext<unknown>(undefined)

/**
 * An option of a List: a Listbox item whose value is one of the Root's `items`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export const TransferListItem = React.memo(function TransferListItem(
  componentProps: TransferListItem.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useTransferListListInstance()
  const row = useVirtualizerItem()
  const props = {
    ...componentProps,
    partKey: React.useId(),
    index: componentProps.index ?? row?.index,
  }
  return (
    <TransferListItemContext.Provider value={componentProps.value}>
      {usePart(instance, 'item', props as UsePartProps, 'div')}
    </TransferListItemContext.Provider>
  )
})

interface TransferListItemExtraState {
  side: TransferListSide
  dragging: boolean
  dropTarget: TransferListDropPosition | null
}

export interface TransferListItemState extends ListboxItemState, TransferListItemExtraState {}

export interface TransferListItemProps extends BaseUIComponentProps<'div', TransferListItemState> {
  children?: React.ReactNode
  /**
   * The item this option shows: an entry of the Root's `items` (or of its value).
   */
  value: any
  /**
   * The zero-based position of the item among the List's shown items. Set it in a virtualized
   * List.
   */
  index?: number | undefined
}

export namespace TransferListItem {
  export type State = TransferListItemState
  export type Props = TransferListItemProps
}
