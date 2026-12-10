import type { JSX } from '@solidjs/web'
import type { TransferListSideState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { TransferListSidePart } from './TransferListSidePart'

/**
 * The available side: holds the Label, the Filter and the List of the items that are not chosen.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListSource(props: TransferListSourceProps) {
  return TransferListSidePart('source', props)
}

export interface TransferListSourceState extends TransferListSideState {}

export interface TransferListSourceProps
  extends
    PartProps<TransferListSourceState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TransferListSource {
  export type State = TransferListSourceState
  export type Props = TransferListSourceProps
}
