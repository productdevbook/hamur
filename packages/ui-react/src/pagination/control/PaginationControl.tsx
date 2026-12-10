'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationControl } from '../root/PaginationRoot'

export interface PaginationControlState {
  /**
   * Whether the control cannot be used: at its bound, or when the pagination is disabled.
   */
  disabled: boolean
}

export interface PaginationControlProps<State extends PaginationControlState>
  extends NativeButtonProps, BaseUIComponentProps<'button', State> {}

export interface PaginationBoundControlProps<
  State extends PaginationControlState,
> extends PaginationControlProps<State> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * Goes to one page. The item of the current page has `aria-current="page"` and keeps its `href`
 * in link mode.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export function PaginationItem(componentProps: PaginationItem.Props): React.ReactElement | null {
  return usePaginationControl('item', componentProps)
}

export interface PaginationItemState extends PaginationControlState {
  /**
   * Whether the item is the current page.
   */
  active: boolean
}

export interface PaginationItemProps extends Omit<
  PaginationControlProps<PaginationItemState>,
  'value'
> {
  /**
   * The page the item goes to, 1-based.
   */
  value: number
}

export namespace PaginationItem {
  export type State = PaginationItemState
  export type Props = PaginationItemProps
}

/**
 * Goes to the first page. It is `aria-disabled`, not `disabled`, on the first page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export function PaginationFirst(componentProps: PaginationFirst.Props): React.ReactElement | null {
  return usePaginationControl('first', componentProps)
}

export interface PaginationFirstState extends PaginationControlState {}

export interface PaginationFirstProps extends PaginationBoundControlProps<PaginationFirstState> {}

export namespace PaginationFirst {
  export type State = PaginationFirstState
  export type Props = PaginationFirstProps
}

/**
 * Goes to the previous page. It is `aria-disabled`, not `disabled`, on the first page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export function PaginationPrevious(
  componentProps: PaginationPrevious.Props,
): React.ReactElement | null {
  return usePaginationControl('previous', componentProps)
}

export interface PaginationPreviousState extends PaginationControlState {}

export interface PaginationPreviousProps extends PaginationBoundControlProps<PaginationPreviousState> {}

export namespace PaginationPrevious {
  export type State = PaginationPreviousState
  export type Props = PaginationPreviousProps
}

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export function PaginationNext(componentProps: PaginationNext.Props): React.ReactElement | null {
  return usePaginationControl('next', componentProps)
}

export interface PaginationNextState extends PaginationControlState {}

export interface PaginationNextProps extends PaginationBoundControlProps<PaginationNextState> {}

export namespace PaginationNext {
  export type State = PaginationNextState
  export type Props = PaginationNextProps
}

/**
 * Goes to the last page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus. Renders nothing while the number of pages is unknown.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export function PaginationLast(componentProps: PaginationLast.Props): React.ReactElement | null {
  return usePaginationControl('last', componentProps)
}

export interface PaginationLastState extends PaginationControlState {}

export interface PaginationLastProps extends PaginationBoundControlProps<PaginationLastState> {}

export namespace PaginationLast {
  export type State = PaginationLastState
  export type Props = PaginationLastProps
}
