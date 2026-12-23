'use client'
import type * as React from 'react'
import { listDetailPrimitive, listDetailTags } from '@hamur/ui-dom/list-detail'
import type {
  ListDetailRootState as CoreListDetailRootState,
  ListDetailStackedChangeEventDetails,
  ListDetailStackedChangeReason,
  ListDetailValueChangeReason,
} from '@hamur/ui-core'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const listDetailParts = createParts(listDetailPrimitive, listDetailTags)

/**
 * Holds the two panes and the open item. Your CSS shows one pane or both, from `data-view`.
 * Renders a `<div>` element.
 */
export const ListDetailRoot = listDetailParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<ListDetailRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ListDetailRootState extends CoreListDetailRootState {}

export type { ListDetailStackedChangeEventDetails }
export type ListDetailStackedChangeEventReason = ListDetailStackedChangeReason
export type ListDetailRootChangeEventReason = ListDetailValueChangeReason
export type ListDetailRootChangeEventDetails =
  BaseUIChangeEventDetails<ListDetailRootChangeEventReason>

type ListDetailFocusOption =
  | boolean
  | React.RefObject<HTMLElement | null>
  | ((interactionType: string) => boolean | HTMLElement | null | void)

export interface ListDetailRootProps extends BaseUIComponentProps<'div', ListDetailRootState> {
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
  export type ChangeEventReason = ListDetailRootChangeEventReason
  export type ChangeEventDetails = ListDetailRootChangeEventDetails
  export type StackedChangeEventReason = ListDetailStackedChangeEventReason
  export type StackedChangeEventDetails = ListDetailStackedChangeEventDetails
}
