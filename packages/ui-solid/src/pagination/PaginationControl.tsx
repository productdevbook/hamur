import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePaginationControl } from './PaginationRoot'

export interface PaginationControlState {
  /**
   * Whether the control cannot be used: at its bound, or when the pagination is disabled.
   */
  disabled: boolean
}

export interface PaginationControlProps<State>
  extends
    PartProps<State>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value'
    > {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * Ignored when the root has `getPageHref`.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface PaginationBoundControlProps<State> extends PaginationControlProps<State> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

// Item

export interface PaginationItemState extends PaginationControlState {
  /**
   * Whether the item is the current page.
   */
  active: boolean
}

export interface PaginationItemProps extends PaginationControlProps<PaginationItemState> {
  /**
   * The page the item goes to, 1-based.
   */
  value: number
}

/**
 * Goes to one page. The item of the current page has `aria-current="page"` and keeps its `href`
 * in link mode.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationItem(props: PaginationItemProps): JSX.Element {
  return usePaginationControl('item', props)
}

export namespace PaginationItem {
  export type State = PaginationItemState
  export type Props = PaginationItemProps
}

// First

export interface PaginationFirstState extends PaginationControlState {}
export interface PaginationFirstProps extends PaginationBoundControlProps<PaginationFirstState> {}

/**
 * Goes to the first page. It is `aria-disabled`, not `disabled`, on the first page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationFirst(props: PaginationFirstProps): JSX.Element {
  return usePaginationControl('first', props)
}

export namespace PaginationFirst {
  export type State = PaginationFirstState
  export type Props = PaginationFirstProps
}

// Previous

export interface PaginationPreviousState extends PaginationControlState {}
export interface PaginationPreviousProps extends PaginationBoundControlProps<PaginationPreviousState> {}

/**
 * Goes to the previous page. It is `aria-disabled`, not `disabled`, on the first page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationPrevious(props: PaginationPreviousProps): JSX.Element {
  return usePaginationControl('previous', props)
}

export namespace PaginationPrevious {
  export type State = PaginationPreviousState
  export type Props = PaginationPreviousProps
}

// Next

export interface PaginationNextState extends PaginationControlState {}
export interface PaginationNextProps extends PaginationBoundControlProps<PaginationNextState> {}

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationNext(props: PaginationNextProps): JSX.Element {
  return usePaginationControl('next', props)
}

export namespace PaginationNext {
  export type State = PaginationNextState
  export type Props = PaginationNextProps
}

// Last

export interface PaginationLastState extends PaginationControlState {}
export interface PaginationLastProps extends PaginationBoundControlProps<PaginationLastState> {}

/**
 * Goes to the last page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus. Renders nothing while the number of pages is unknown.
 * Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationLast(props: PaginationLastProps): JSX.Element {
  return usePaginationControl('last', props)
}

export namespace PaginationLast {
  export type State = PaginationLastState
  export type Props = PaginationLastProps
}
