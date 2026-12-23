import type { ChangeEventDetails } from '@hamur/ui-core'
import type {
  ListDetailBackState as CoreListDetailBackState,
  ListDetailDetailState as CoreListDetailDetailState,
  ListDetailItemState as CoreListDetailItemState,
  ListDetailListState as CoreListDetailListState,
  ListDetailRootState as CoreListDetailRootState,
  ListDetailStackedChangeEventDetails,
  ListDetailStackedChangeReason,
  ListDetailValueChangeReason,
} from '@hamur/ui-core'
import { listDetailPrimitive, listDetailTags } from '@hamur/ui-dom/list-detail'
import { createParts, resolveElementTarget } from '../primitive'
import type { Parts, RootCapability } from '../primitive'

export interface ListDetailRootState extends CoreListDetailRootState {}
export interface ListDetailListState extends CoreListDetailListState {}
export interface ListDetailItemState extends CoreListDetailItemState {}
export interface ListDetailDetailState extends CoreListDetailDetailState {}
export interface ListDetailTitleState {}
export interface ListDetailBackState extends CoreListDetailBackState {}
export interface ListDetailEmptyState {}
export type { ListDetailStackedChangeEventDetails }
export type ListDetailStackedChangeEventReason = ListDetailStackedChangeReason
export type ListDetailRootChangeEventReason = ListDetailValueChangeReason
export type ListDetailRootChangeEventDetails = ChangeEventDetails<ListDetailRootChangeEventReason>

const toFocusOption = (value: unknown) => {
  if (value === undefined || typeof value === 'boolean') return value
  return (interactionType: string) =>
    resolveElementTarget(typeof value === 'function' ? value(interactionType) : value)
}

const listDetailRoot: RootCapability = {
  props: {},
  before(props) {
    return () => ({
      initialFocus: toFocusOption(props.initialFocus),
      finalFocus: toFocusOption(props.finalFocus),
    })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

type ListDetailParts = Parts<typeof listDetailPrimitive, typeof listDetailTags>

const parts: ListDetailParts = createParts(listDetailPrimitive, listDetailTags, listDetailRoot)

/**
 * Holds the two panes and the open item. Your CSS shows one pane or both, from `data-view`.
 * Renders a `<div>` element.
 */
export const ListDetailRoot: ListDetailParts['Root'] = parts.Root

/**
 * The list pane. Use `render` for a `<nav>` or a named `<section>`.
 * Renders a `<div>` element.
 */
export const ListDetailList: ListDetailParts['List'] = parts.List

/**
 * Opens an item, with `aria-current` while it is open. Use `render` with `nativeButton={false}`
 * for a router's link. Renders a `<button>` element.
 */
export const ListDetailItem: ListDetailParts['Item'] = parts.Item

/**
 * The detail pane, named by its Title when `render` makes it a landmark. Keep it in the page
 * while no item is open. Renders a `<div>` element.
 */
export const ListDetailDetail: ListDetailParts['Detail'] = parts.Detail

/**
 * The heading of the detail, which has the focus when a stacked detail is shown.
 * Renders an `<h2>` element.
 */
export const ListDetailTitle: ListDetailParts['Title'] = parts.Title

/**
 * Goes back to the list. Hidden while both panes are shown. Use `render` with
 * `nativeButton={false}` for a link to the list. Renders a `<button>` element.
 */
export const ListDetailBack: ListDetailParts['Back'] = parts.Back

/**
 * What the Detail shows while no item is open.
 * Renders a `<div>` element.
 */
export const ListDetailEmpty: ListDetailParts['Empty'] = parts.Empty

export const ListDetail = {
  Root: ListDetailRoot,
  List: ListDetailList,
  Item: ListDetailItem,
  Detail: ListDetailDetail,
  Title: ListDetailTitle,
  Back: ListDetailBack,
  Empty: ListDetailEmpty,
}
