'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTransferListListInstance } from '../list/TransferListList'

/**
 * The text of an item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListItemText(
  componentProps: TransferListItemText.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useTransferListListInstance(), 'itemText', componentProps as UsePartProps, 'div')
}

export interface TransferListItemTextState {}

export interface TransferListItemTextProps extends BaseUIComponentProps<
  'div',
  TransferListItemTextState
> {}

export namespace TransferListItemText {
  export type State = TransferListItemTextState
  export type Props = TransferListItemTextProps
}
