'use client'
import * as React from 'react'
import type { TransferListSideState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { TransferListSidePart } from '../side/TransferListSidePart'

/**
 * The chosen side: holds the Label, the Filter and the List of the items in the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListTarget(
  componentProps: TransferListTarget.Props & React.RefAttributes<HTMLDivElement>,
) {
  return <TransferListSidePart side="target" componentProps={componentProps} />
}

export interface TransferListTargetState extends TransferListSideState {}

export interface TransferListTargetProps extends BaseUIComponentProps<
  'div',
  TransferListTargetState
> {}

export namespace TransferListTarget {
  export type State = TransferListTargetState
  export type Props = TransferListTargetProps
}
