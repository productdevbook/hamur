'use client'
import * as React from 'react'
import type { TransferListSide } from '@hamur/ui-core'
import type { TransferListQueryChangeReason } from '@hamur/ui-dom'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { NOOP } from '../../internals/noop'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { Input, InputState } from '../../input'
import { useTransferListInstance } from '../root/TransferListRoot'
import { useTransferListSideContext } from '../side/TransferListSideContext'

/**
 * A search field that filters its List as the user types. Down moves focus to the first shown
 * item; Escape clears the query.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListFilter(
  componentProps: TransferListFilter.Props & React.RefAttributes<HTMLInputElement>,
) {
  const instance = useTransferListInstance()
  const { side, listId } = useTransferListSideContext('Filter')
  // The slot's `input` sets the query; React wants a handler beside the controlled `value`.
  const props = {
    ...componentProps,
    partKey: React.useId(),
    id: useBaseUiId(componentProps.id),
    side,
    listId,
    onChange: componentProps.onChange ?? NOOP,
  }
  return usePart(instance, 'filter', props as UsePartProps, 'input')
}

interface TransferListFilterExtraState {
  side: TransferListSide
  filtered: boolean
}

export interface TransferListFilterState extends InputState, TransferListFilterExtraState {}

export interface TransferListFilterProps extends Omit<
  Input.Props,
  'value' | 'defaultValue' | 'onValueChange' | 'name' | 'className' | 'style' | 'render'
> {
  /**
   * The query. Use when controlled.
   */
  value?: string | undefined
  /**
   * The query when the component is initially rendered, and what a form reset brings back.
   * Use when uncontrolled.
   */
  defaultValue?: string | undefined
  /**
   * Event handler called when the query changes.
   */
  onValueChange?:
    | ((query: string, eventDetails: TransferListFilter.ChangeEventDetails) => void)
    | undefined
  className?: string | ((state: TransferListFilterState) => string | undefined) | undefined
  style?:
    | React.CSSProperties
    | ((state: TransferListFilterState) => React.CSSProperties | undefined)
    | undefined
  render?: Input.Props['render']
}

export type TransferListFilterChangeEventReason = TransferListQueryChangeReason

export type TransferListFilterChangeEventDetails =
  BaseUIChangeEventDetails<TransferListFilterChangeEventReason>

export namespace TransferListFilter {
  export type State = TransferListFilterState
  export type Props = TransferListFilterProps
  export type ChangeEventReason = TransferListFilterChangeEventReason
  export type ChangeEventDetails = TransferListFilterChangeEventDetails
}
