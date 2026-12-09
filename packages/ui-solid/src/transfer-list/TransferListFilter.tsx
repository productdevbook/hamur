import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ChangeEventDetails as CoreChangeEventDetails, TransferListSide } from '@hamur/ui-core'
import type { TransferListQueryChangeReason } from '@hamur/ui-dom'
import type { InputProps, InputState } from '../input/Input'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTransferListInstance, useTransferListSideContext } from './context'

/**
 * A search field that filters its List as the user types. Down moves focus to the first shown
 * item; Escape clears the query.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListFilter(props: TransferListFilterProps): JSX.Element {
  const instance = useTransferListInstance()
  const context = useTransferListSideContext('Filter')
  const id = useBaseUiId(() => props.id)
  return usePart(
    instance,
    'filter',
    merge(props, {
      key: createUniqueId(),
      get id() {
        return id()
      },
      side: context.side,
      get listId() {
        return context.listId
      },
    }) as UsePartProps,
    'input',
  )
}

export interface TransferListFilterState extends InputState {
  /**
   * The side of the Filter's List.
   */
  side: TransferListSide
  /**
   * Whether the Filter has a query.
   */
  filtered: boolean
}

export interface TransferListFilterProps
  extends
    Omit<
      InputProps,
      'value' | 'defaultValue' | 'onValueChange' | 'name' | 'className' | 'style' | 'render'
    >,
    Pick<PartProps<TransferListFilterState>, 'className' | 'style' | 'render'> {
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
    | ((query: string, eventDetails: TransferListFilterChangeEventDetails) => void)
    | undefined
}

export type TransferListFilterChangeEventReason = TransferListQueryChangeReason
export type TransferListFilterChangeEventDetails =
  CoreChangeEventDetails<TransferListFilterChangeEventReason>

export namespace TransferListFilter {
  export type State = TransferListFilterState
  export type Props = TransferListFilterProps
  export type ChangeEventReason = TransferListFilterChangeEventReason
  export type ChangeEventDetails = TransferListFilterChangeEventDetails
}
