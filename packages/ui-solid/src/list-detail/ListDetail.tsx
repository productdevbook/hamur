import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { listDetailPrimitive, listDetailTags } from '@hamur/ui-dom/list-detail'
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
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const listDetailParts = createParts(listDetailPrimitive, listDetailTags)

export type { ListDetailStackedChangeEventDetails }
export type ListDetailStackedChangeEventReason = ListDetailStackedChangeReason
export type ListDetailRootChangeEventReason = ListDetailValueChangeReason
export type ListDetailRootChangeEventDetails = ChangeEventDetails<ListDetailRootChangeEventReason>

type ListDetailFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | ((interactionType: string) => boolean | HTMLElement | null | void)

/**
 * Holds the two panes and the open item. Your CSS shows one pane or both, from `data-view`.
 * Renders a `<div>` element.
 */
export function ListDetailRoot(props: ListDetailRootProps): JSX.Element {
  return createComponent(listDetailParts.Root, props as never)
}

export interface ListDetailRootState extends CoreListDetailRootState {}

export interface ListDetailRootProps
  extends
    PartProps<ListDetailRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The open item, `null` with none. Stacked, it decides the pane that is shown. Use when
   * controlled, with the id of the route for a URL per item.
   */
  value?: string | null | undefined
  /**
   * The item that is open when first rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when an Item or Back is pressed. `eventDetails.cancel()` keeps the pane.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: ListDetailRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when your CSS starts or stops showing one pane at a time, and after
   * mounting stacked.
   */
  onStackedChange?:
    | ((stacked: boolean, eventDetails: ListDetailStackedChangeEventDetails) => void)
    | undefined
  /**
   * Determines the element to focus when a stacked detail is shown: the Title by default, else
   * the Detail. `false` leaves the focus to you.
   */
  initialFocus?: ListDetailFocusOption | undefined
  /**
   * Determines the element to focus when the list is shown again: the Item that was open by
   * default, else the last focused element of the List, else the List. Use it for a deleted item
   * or a virtualized list. `false` leaves the focus to you.
   */
  finalFocus?: ListDetailFocusOption | undefined
}

export namespace ListDetailRoot {
  export type State = ListDetailRootState
  export type Props = ListDetailRootProps
}

/**
 * The list pane. Use `render` for a `<nav>` or a named `<section>`.
 * Renders a `<div>` element.
 */
export function ListDetailList(props: ListDetailListProps): JSX.Element {
  return createComponent(listDetailParts.List, props as never)
}

export interface ListDetailListState extends CoreListDetailListState {}

export interface ListDetailListProps
  extends
    PartProps<ListDetailListState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ListDetailList {
  export type State = ListDetailListState
  export type Props = ListDetailListProps
}

/**
 * Opens an item, with `aria-current` while it is open. Use `render` with `nativeButton={false}`
 * for a router's link. Renders a `<button>` element.
 */
export function ListDetailItem(props: ListDetailItemProps): JSX.Element {
  return createComponent(listDetailParts.Item, props as never)
}

export interface ListDetailItemState extends CoreListDetailItemState {}

export interface ListDetailItemProps
  extends
    PartProps<ListDetailItemState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value' | 'disabled'
    > {
  /**
   * The item the press opens.
   */
  value: string
  /**
   * Whether the item ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is a link.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ListDetailItem {
  export type State = ListDetailItemState
  export type Props = ListDetailItemProps
}

/**
 * The detail pane, named by its Title when `render` makes it a landmark. Keep it in the page
 * while no item is open. Renders a `<div>` element.
 */
export function ListDetailDetail(props: ListDetailDetailProps): JSX.Element {
  return createComponent(listDetailParts.Detail, props as never)
}

export interface ListDetailDetailState extends CoreListDetailDetailState {}

export interface ListDetailDetailProps
  extends
    PartProps<ListDetailDetailState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ListDetailDetail {
  export type State = ListDetailDetailState
  export type Props = ListDetailDetailProps
}

/**
 * The heading of the detail, which has the focus when a stacked detail is shown.
 * Renders an `<h2>` element.
 */
export function ListDetailTitle(props: ListDetailTitleProps): JSX.Element {
  return createComponent(listDetailParts.Title, props as never)
}

export interface ListDetailTitleState {}

export interface ListDetailTitleProps
  extends
    PartProps<ListDetailTitleState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ListDetailTitle {
  export type State = ListDetailTitleState
  export type Props = ListDetailTitleProps
}

/**
 * Goes back to the list. Hidden while both panes are shown. Use `render` with
 * `nativeButton={false}` for a link to the list. Renders a `<button>` element.
 */
export function ListDetailBack(props: ListDetailBackProps): JSX.Element {
  return createComponent(listDetailParts.Back, props as never)
}

export interface ListDetailBackState extends CoreListDetailBackState {}

export interface ListDetailBackProps
  extends
    PartProps<ListDetailBackState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is a link.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ListDetailBack {
  export type State = ListDetailBackState
  export type Props = ListDetailBackProps
}

/**
 * What the Detail shows while no item is open.
 * Renders a `<div>` element.
 */
export function ListDetailEmpty(props: ListDetailEmptyProps): JSX.Element {
  return createComponent(listDetailParts.Empty, props as never)
}

export interface ListDetailEmptyState {}

export interface ListDetailEmptyProps
  extends
    PartProps<ListDetailEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ListDetailEmpty {
  export type State = ListDetailEmptyState
  export type Props = ListDetailEmptyProps
}
