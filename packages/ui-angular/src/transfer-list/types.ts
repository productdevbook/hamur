import type {
  ChangeEventDetails,
  TransferListActionName,
  TransferListChangeEventDetails,
  TransferListChangeEventReason,
  TransferListLabels,
  TransferListSide,
} from '@hamur/ui-core'

export type { TransferListActionName, TransferListSide }

export type TransferListRootChangeEventReason = TransferListChangeEventReason
export type TransferListRootChangeEventDetails = TransferListChangeEventDetails
export type TransferListRootLabels = TransferListLabels

/** `valueChange`: items were moved or the chosen items reordered. */
export interface TransferListValueChangeEvent {
  value: any[]
  details: TransferListRootChangeEventDetails
}

export interface TransferListRootActions {
  /**
   * Does what an Action with this `action` does on press, on the current selection. Returns
   * `false` when the action does not apply or the change was canceled.
   */
  move(action: TransferListActionName): boolean
}

export interface TransferListFilterValueChangeEvent {
  value: string
  details: ChangeEventDetails<any>
}

/** `selectionChange`: the selection of a List changes. */
export interface TransferListSelectionChangeEvent {
  value: any[]
  details: ChangeEventDetails<any>
}
