import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TransferListSideState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTransferListInstance, useTransferListSideContext } from './context'

/**
 * The visible name of a List. Its text also names the List in the announcements and in the
 * Actions' default names.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListLabel(props: TransferListLabelProps): JSX.Element {
  const instance = useTransferListInstance()
  const context = useTransferListSideContext('Label')
  return usePart(
    instance,
    'label',
    merge(props, {
      key: createUniqueId(),
      side: context.side,
      get id() {
        return props.id ?? context.labelId
      },
    }) as UsePartProps,
    'div',
  )
}

export interface TransferListLabelState extends TransferListSideState {}

export interface TransferListLabelProps
  extends
    PartProps<TransferListLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace TransferListLabel {
  export type State = TransferListLabelState
  export type Props = TransferListLabelProps
}
