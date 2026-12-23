import type { ChangeEventDetails, REASONS } from './events'

/**
 * The pure decisions of ListDetail: the pane a value shows, the direction of a change, whether the
 * panes are stacked from what is painted, which pane focus moves to, and the development warning.
 * Nothing here reads the DOM.
 */

export type ListDetailPane = 'list' | 'detail'

export type ListDetailActivationDirection = 'forward' | 'backward'

export type ListDetailValueChangeReason = typeof REASONS.itemPress | typeof REASONS.closePress

export type ListDetailStackedChangeReason = typeof REASONS.none | typeof REASONS.containerResize

export type ListDetailStackedChangeEventDetails = ChangeEventDetails<ListDetailStackedChangeReason>

export interface ListDetailRootState {
  /** The open item, `null` with none. */
  value: string | null
  /** The pane a stacked layout shows. */
  view: ListDetailPane
  /** Whether one pane is shown at a time, as last observed. */
  stacked: boolean
  /** The direction of the last change, `undefined` before one. */
  activationDirection: ListDetailActivationDirection | undefined
}

export interface ListDetailListState {
  stacked: boolean
}

export interface ListDetailDetailState {
  stacked: boolean
  /** Whether no item is open. */
  empty: boolean
}

export interface ListDetailItemState {
  /** Whether the item is the open one. */
  selected: boolean
  disabled: boolean
}

export interface ListDetailBackState {
  stacked: boolean
}

export const getListDetailView = (value: string | null): ListDetailPane =>
  value === null ? 'list' : 'detail'

/**
 * The direction of the last change, which is the direction of the value it ended on: forward into
 * an item, backward to the list. `undefined` while the value has not changed.
 */
export const getListDetailActivationDirection = (
  value: string | null,
  changed: boolean,
): ListDetailActivationDirection | undefined => {
  if (!changed) return undefined
  return value === null ? 'backward' : 'forward'
}

export interface ListDetailPainted {
  root: boolean
  list: boolean
  detail: boolean
}

/** Whether one pane of the two is painted; `null` when a hidden Root, or no pane, says nothing. */
export function getListDetailStacked(painted: ListDetailPainted): boolean | null {
  if (!painted.root || (!painted.list && !painted.detail)) return null
  return painted.list !== painted.detail
}

export interface ListDetailFocusInput {
  /** The value before the change, the same as `to` when only the layout changed. */
  from: string | null
  to: string | null
  /** Whether the panes are stacked now. */
  stacked: boolean
  /** Where focus was: a pane, elsewhere in the Root, or `null` outside it. */
  focus: ListDetailPane | 'root' | null
  /** Whether the element that had it is no longer rendered. */
  lost: boolean
}

/**
 * The pane focus moves to, `null` to leave it. Stacked, it follows the pane that is shown, and a
 * change of item inside the detail starts at its Title. Side by side it moves only when a change
 * took the focused element away.
 */
export function getListDetailFocusMove(input: ListDetailFocusInput): ListDetailPane | null {
  const { focus, lost } = input
  if (focus === null) return null
  const view = getListDetailView(input.to)
  const changed = input.from !== input.to
  if (!input.stacked) {
    if (!changed || !lost) return null
    return focus === 'list' ? 'list' : view
  }
  if (focus === 'root') return lost ? view : null
  if (focus !== view) return view
  return changed && (lost || view === 'detail') ? view : null
}

export const LIST_DETAIL_PANES_WARNING =
  'ListDetail: the Root is rendered without both of its panes, so it cannot tell whether they are ' +
  'stacked and moves no focus between them. Render one <ListDetail.List> and one ' +
  '<ListDetail.Detail>, and leave the Detail in the page while no item is open.'
