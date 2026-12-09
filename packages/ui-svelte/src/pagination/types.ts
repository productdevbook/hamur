import type { Snippet } from 'svelte'
import type { HTMLSelectAttributes } from 'svelte/elements'
import type {
  ChangeEventDetails,
  PaginationChangeReason,
  PaginationEntry,
  PaginationLabels,
} from '@hamur/ui-core'
import type { PaginationFocusMode } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'

export type PaginationRootChangeEventReason = Exclude<PaginationChangeReason, 'none'>
export type PaginationRootChangeEventDetails = ChangeEventDetails<PaginationRootChangeEventReason>
export type PaginationRootPageSizeChangeEventReason = 'page-size-change'
export type PaginationRootPageSizeChangeEventDetails =
  ChangeEventDetails<PaginationRootPageSizeChangeEventReason>
export type PaginationRootLabels = PaginationLabels

export interface PaginationRootState {
  /** Whether the pagination is disabled. */
  disabled: boolean
}

export interface PaginationRootProps extends PartProps<PaginationRootState> {
  /** The current page, 1-based. Use when controlled. */
  value?: number | undefined
  /**
   * The page when the pagination is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultValue?: number | undefined
  /** Event handler called when the page changes. It runs only when the page differs. */
  onValueChange?:
    | ((value: number, eventDetails: PaginationRootChangeEventDetails) => void)
    | undefined
  /**
   * The number of pages. Wins over `itemCount`. Without `totalPages` and `itemCount` the number
   * of pages is unknown: Next stays enabled while `hasNextPage` holds and Last renders nothing.
   */
  totalPages?: number | undefined
  /**
   * The number of items. With the page size, it gives the number of pages when `totalPages` is
   * not given, and the item range of `Status` and `Value`.
   */
  itemCount?: number | undefined
  /** The number of items per page. Use when controlled. */
  pageSize?: number | undefined
  /**
   * The number of items per page when the pagination is initially rendered.
   * @default 10
   */
  defaultPageSize?: number | undefined
  /** Event handler called when the page size changes from `Pagination.PageSize`. */
  onPageSizeChange?:
    | ((pageSize: number, eventDetails: PaginationRootPageSizeChangeEventDetails) => void)
    | undefined
  /**
   * The number of pages shown on each side of the current page.
   * @default 1
   */
  siblingCount?: number | undefined
  /**
   * The number of pages always shown at each end.
   * @default 1
   */
  boundaryCount?: number | undefined
  /**
   * Whether the range keeps the same number of entries on every page, so the controls do not
   * move. When `false`, only `siblingCount` pages show beside the current one near the ends.
   * @default true
   */
  fixedItems?: boolean | undefined
  /**
   * Whether a next page exists while the number of pages is unknown.
   * @default true
   */
  hasNextPage?: boolean | undefined
  /**
   * Builds the `href` of a page. When given, every control renders an `<a>`; otherwise a
   * `<button>`.
   */
  getPageHref?: ((page: number) => string) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * How focus moves between the controls: `'tab'` makes each a Tab stop; `'roving'` gives one
   * Tab stop, and the arrow keys, Home and End move between the controls.
   * @default 'tab'
   */
  focusMode?: PaginationFocusMode | undefined
  /**
   * The orientation the arrow keys follow in `focusMode="roving"`.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * Whether the arrow keys wrap from the last control to the first in `focusMode="roving"`.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * The texts, in English by default. `{page}`, `{totalPages}`, `{pageSize}`, `{start}`, `{end}`
   * and `{itemCount}` are replaced.
   */
  labels?: Partial<PaginationLabels> | undefined
  [attribute: string]: unknown
}

export type PaginationCollectionEntry = PaginationEntry

export interface PaginationCollectionProps {
  /**
   * Renders one entry: `{ type: 'page', value, key }` or
   * `{ type: 'ellipsis', position: 'start' | 'end', key }`.
   */
  children: Snippet<[entry: PaginationEntry, index: number]>
}

export interface PaginationControlState {
  /** Whether the control cannot be used: at its bound, or when the pagination is disabled. */
  disabled: boolean
}

export interface PaginationControlProps<State> extends PartProps<State> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface PaginationItemState extends PaginationControlState {
  /** Whether the item is the current page. */
  active: boolean
}

export interface PaginationItemProps extends PaginationControlProps<PaginationItemState> {
  /** The page the item goes to, 1-based. */
  value: number
  [attribute: string]: unknown
}

export interface PaginationFirstState extends PaginationControlState {}

export interface PaginationFirstProps extends PaginationControlProps<PaginationFirstState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  [attribute: string]: unknown
}

export interface PaginationPreviousState extends PaginationControlState {}

export interface PaginationPreviousProps extends PaginationControlProps<PaginationPreviousState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  [attribute: string]: unknown
}

export interface PaginationNextState extends PaginationControlState {}

export interface PaginationNextProps extends PaginationControlProps<PaginationNextState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  [attribute: string]: unknown
}

export interface PaginationLastState extends PaginationControlState {}

export interface PaginationLastProps extends PaginationControlProps<PaginationLastState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  [attribute: string]: unknown
}

export interface PaginationEllipsisState {
  /**
   * Whether the hidden pages are before or after the current page; unset outside
   * `Pagination.Collection`.
   */
  position: 'start' | 'end' | undefined
}

export interface PaginationEllipsisProps extends PartProps<PaginationEllipsisState> {
  [attribute: string]: unknown
}

export interface PaginationValueValues {
  /** The current page. */
  page: number
  /** The number of pages, `null` while it is unknown. */
  totalPages: number | null
  /** The number of items per page. */
  pageSize: number
  /** The first item of the page, 1-based; 0 when there are no items. */
  start: number
  /** The last item of the page; 0 when there are no items. */
  end: number
  /** The number of items, `null` when it is not given. */
  itemCount: number | null
}

export interface PaginationValueState {}

export interface PaginationValueProps extends Pick<
  PartProps<PaginationValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * The text: a snippet of the page, the number of pages, the page size and the item range.
   */
  children?: Snippet<[values: PaginationValueValues]> | undefined
  [attribute: string]: unknown
}

export interface PaginationStatusState {}

export interface PaginationStatusProps extends Pick<
  PartProps<PaginationStatusState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
}

export interface PaginationPageSizeState {
  /** Whether the pagination is disabled. */
  disabled: boolean
}

export interface PaginationPageSizeProps
  extends PartProps<PaginationPageSizeState>, Omit<HTMLSelectAttributes, keyof PartProps> {
  /**
   * The sizes to choose from. The current page size is added when it is missing.
   * Defaults to `[10, 20, 50, 100]`.
   */
  options?: readonly number[] | undefined
  [attribute: string]: unknown
}
