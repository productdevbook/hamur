'use client'
import * as React from 'react'
import type { TransferListSideState } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransferListInstance } from '../root/TransferListRoot'
import { useTransferListSideContext } from '../side/TransferListSideContext'

/**
 * Content shown while its List shows no item, on the server too. It describes the empty List
 * and has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListEmpty(
  componentProps: TransferListEmpty.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useTransferListInstance()
  const { side, emptyId } = useTransferListSideContext('Empty')
  const props = { ...componentProps, partKey: React.useId(), side, emptyId }
  return usePart(instance, 'empty', props as UsePartProps, 'div')
}

export interface TransferListEmptyState extends TransferListSideState {}

export interface TransferListEmptyProps extends BaseUIComponentProps<
  'div',
  TransferListEmptyState
> {}

export namespace TransferListEmpty {
  export type State = TransferListEmptyState
  export type Props = TransferListEmptyProps
}
