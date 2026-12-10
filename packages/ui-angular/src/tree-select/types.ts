import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { TreeLoadChildrenErrorEvent, TreeRootChangeEventDetails } from '../tree/types'

export type TreeSelectRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.clearPress
  | typeof REASONS.none

export type TreeSelectRootChangeEventDetails = Omit<TreeRootChangeEventDetails, 'reason'> & {
  reason: TreeSelectRootChangeEventReason
}

export type TreeSelectRootInputValueChangeEventDetails = ChangeEventDetails<
  typeof REASONS.inputChange | typeof REASONS.inputClear
>

/** `valueChange`: an array when `multiple`; with `cascade`, in the `cascadeValue` form. */
export interface TreeSelectValueChangeEvent {
  value: any
  details: TreeSelectRootChangeEventDetails
}

/** `inputValueChange`: the text of `hamurTreeSelectInput`. */
export interface TreeSelectInputValueChangeEvent {
  value: string
  details: TreeSelectRootInputValueChangeEventDetails
}

export type TreeSelectFilter = (
  item: any,
  query: string,
  itemToString?: (item: any) => string,
) => boolean

/** `loadChildrenError`: `loadChildren` rejected for `item`. */
export type TreeSelectLoadChildrenErrorEvent = TreeLoadChildrenErrorEvent
