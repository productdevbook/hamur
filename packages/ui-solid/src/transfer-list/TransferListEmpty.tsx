import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TransferListSideState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTransferListInstance, useTransferListSideContext } from './context'

/**
 * Content shown while its List shows no item, on the server too. It describes the empty List
 * and has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListEmpty(props: TransferListEmptyProps): JSX.Element {
  const instance = useTransferListInstance()
  const context = useTransferListSideContext('Empty')
  return usePart(
    instance,
    'empty',
    merge(props, {
      key: createUniqueId(),
      side: context.side,
      get emptyId() {
        return context.emptyId
      },
    }) as UsePartProps,
    'div',
  )
}

export interface TransferListEmptyState extends TransferListSideState {}

export interface TransferListEmptyProps
  extends
    PartProps<TransferListEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TransferListEmpty {
  export type State = TransferListEmptyState
  export type Props = TransferListEmptyProps
}
