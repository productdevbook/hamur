import type { Snippet } from 'svelte'
import type {
  OverflowListActions,
  OverflowListChangeEventDetails,
  OverflowListChangeReason,
  OverflowListCollapseFrom,
  OverflowListHiddenItem,
  OverflowListIndicatorState as CoreOverflowListIndicatorState,
  OverflowListItemState as CoreOverflowListItemState,
  OverflowListLabels,
  OverflowListOrientation,
  OverflowListRootState as CoreOverflowListRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface OverflowListRootState extends CoreOverflowListRootState {}

export type OverflowListRootChangeEventReason = OverflowListChangeReason
export type OverflowListRootChangeEventDetails = OverflowListChangeEventDetails
export type OverflowListRootActions = OverflowListActions
export type OverflowListRootLabels = OverflowListLabels
export type OverflowListRootHiddenItem = OverflowListHiddenItem

export interface OverflowListRootProps extends PartProps<OverflowListRootState> {
  /**
   * The axis the Items are measured on.
   * @default 'horizontal'
   */
  orientation?: OverflowListOrientation | undefined
  /**
   * The side whose Items hide first, among Items of equal priority.
   * @default 'end'
   */
  collapseFrom?: OverflowListCollapseFrom | undefined
  /** The most Items shown, pinned ones included. The measurement can only hide more. */
  maxVisibleItems?: number | undefined
  /** Called when the set of hidden Items changes, with the hidden Items in DOM order. */
  onHiddenItemsChange?:
    | ((
        hiddenItems: OverflowListRootHiddenItem[],
        eventDetails: OverflowListRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The trigger's name, given to the Indicator's state as `label`; `{count}` is replaced by the
   * number of hidden Items.
   */
  labels?: Partial<OverflowListRootLabels> | undefined
  /** A ref to imperative actions: `measure()` measures again. */
  actionsRef?: { current: OverflowListRootActions | null } | undefined
  /**
   * Whether to fit the server-rendered row with an inline script before the page hydrates.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export interface OverflowListItemState extends CoreOverflowListItemState {}

export interface OverflowListItemProps extends PartProps<OverflowListItemState> {
  /** The Item's value, given to `OverflowList.HiddenItems` while it is hidden. */
  value?: string | undefined
  /**
   * Whether the Item is never hidden.
   * @default false
   */
  pinned?: boolean | undefined
  /**
   * The Item's priority: lower values hide first.
   * @default 0
   */
  priority?: number | undefined
}

export interface OverflowListIndicatorState extends CoreOverflowListIndicatorState {}

export interface OverflowListIndicatorProps extends Pick<
  PartProps<OverflowListIndicatorState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * Whether the Indicator shows while no Item is hidden.
   * @default false
   */
  alwaysVisible?: boolean | undefined
  /** The trigger: content, or a snippet of the Indicator's state. */
  children?: Snippet<[state: OverflowListIndicatorState]> | undefined
}

export type OverflowListHiddenItemsEntry = OverflowListHiddenItem

export interface OverflowListHiddenItemsProps {
  /** Renders one hidden Item: `{ value, index }`, `index` being its place among all Items. */
  children: Snippet<[entry: OverflowListHiddenItemsEntry]>
}
