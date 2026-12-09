import type { JSX } from '@solidjs/web'
import type { TransferListSideState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { TransferListSidePart } from './TransferListSidePart'

/**
 * The chosen side: holds the Label, the Filter and the List of the items in the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListTarget(props: TransferListTargetProps) {
  return TransferListSidePart('target', props)
}

export interface TransferListTargetState extends TransferListSideState {}

export interface TransferListTargetProps
  extends
    PartProps<TransferListTargetState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TransferListTarget {
  export type State = TransferListTargetState
  export type Props = TransferListTargetProps
}
