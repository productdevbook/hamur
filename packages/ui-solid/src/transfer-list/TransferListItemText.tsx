import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTransferListListInstance } from './context'

/**
 * The text of an item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListItemText(props: TransferListItemTextProps): JSX.Element {
  return usePart(useTransferListListInstance(), 'itemText', props as UsePartProps, 'div')
}

export interface TransferListItemTextState {}

export interface TransferListItemTextProps
  extends
    PartProps<TransferListItemTextState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TransferListItemText {
  export type State = TransferListItemTextState
  export type Props = TransferListItemTextProps
}
