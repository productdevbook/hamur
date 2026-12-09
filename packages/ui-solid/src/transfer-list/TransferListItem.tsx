import { createComponent, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TransferListDropPosition, TransferListSide } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import type { ListboxItemState } from '../listbox/ListboxItem'
import {
  TransferListItemValueContextProvider,
  useTransferListItemIndexContext,
  useTransferListListInstance,
} from './context'

/**
 * An option of a List: a Listbox item whose value is one of the Root's `items`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListItem(props: TransferListItemProps): JSX.Element {
  const instance = useTransferListListInstance()
  const row = useVirtualizerItem()
  const indexContext = useTransferListItemIndexContext()
  const index = () =>
    (indexContext && props.index === indexContext.initial ? indexContext.index() : props.index) ??
    row?.index
  const own = merge(untrack(() => row?.elementProps) ?? {}, props, {
    key: createUniqueId(),
    get index() {
      return index()
    },
  })
  return createComponent(TransferListItemValueContextProvider, {
    value: () => props.value,
    get children() {
      return usePart(instance, 'item', own as UsePartProps, 'div')
    },
  })
}

export interface TransferListItemState extends ListboxItemState {
  /**
   * The side of the item's List.
   */
  side: TransferListSide
  /**
   * Whether the item is being dragged.
   */
  dragging: boolean
  /**
   * Where a drop on the item places the dragged items, or `null`.
   */
  dropTarget: TransferListDropPosition | null
}

export interface TransferListItemProps
  extends
    PartProps<TransferListItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
