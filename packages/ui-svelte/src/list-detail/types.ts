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
import type { PartProps } from '../internals/primitive.svelte'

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

type ListDetailFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | ((interactionType: string) => boolean | HTMLElement | null | void)

export interface ListDetailRootProps extends Omit<PartProps<ListDetailRootState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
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

export interface ListDetailListProps extends Omit<PartProps<ListDetailListState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}

export interface ListDetailItemProps extends Omit<PartProps<ListDetailItemState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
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

export interface ListDetailDetailProps extends Omit<PartProps<ListDetailDetailState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}

export interface ListDetailTitleProps extends Omit<PartProps<ListDetailTitleState>, 'ref'> {
  ref?: HTMLHeadingElement | null | undefined
}

export interface ListDetailBackProps extends Omit<PartProps<ListDetailBackState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is a link.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface ListDetailEmptyProps extends Omit<PartProps<ListDetailEmptyState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}
