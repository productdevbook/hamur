'use client'
import * as React from 'react'
import type { TransferListSideState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { TransferListSidePart } from '../side/TransferListSidePart'

/**
 * The available side: holds the Label, the Filter and the List of the items that are not chosen.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListSource(
  componentProps: TransferListSource.Props & React.RefAttributes<HTMLDivElement>,
) {
  return <TransferListSidePart side="source" componentProps={componentProps} />
}

export interface TransferListSourceState extends TransferListSideState {}

export interface TransferListSourceProps extends BaseUIComponentProps<
  'div',
  TransferListSourceState
> {}

export namespace TransferListSource {
  export type State = TransferListSourceState
  export type Props = TransferListSourceProps
}
