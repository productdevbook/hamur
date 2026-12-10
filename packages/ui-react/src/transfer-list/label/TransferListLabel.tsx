'use client'
import * as React from 'react'
import type { TransferListSideState } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransferListInstance } from '../root/TransferListRoot'
import { useTransferListSideContext } from '../side/TransferListSideContext'

/**
 * The visible name of a List. Its text also names the List in the announcements and in the
 * Actions' default names.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListLabel(
  componentProps: TransferListLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useTransferListInstance()
  const { side, labelId } = useTransferListSideContext('Label')
  const props = {
    ...componentProps,
    partKey: React.useId(),
    side,
    id: componentProps.id ?? labelId,
  }
  return usePart(instance, 'label', props as UsePartProps, 'div')
}

export interface TransferListLabelState extends TransferListSideState {}

export interface TransferListLabelProps extends BaseUIComponentProps<
  'div',
  TransferListLabelState
> {}

export namespace TransferListLabel {
  export type State = TransferListLabelState
  export type Props = TransferListLabelProps
}
