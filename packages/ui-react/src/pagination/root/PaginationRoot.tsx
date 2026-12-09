'use client'
import * as React from 'react'
import type { PaginationChangeReason, PaginationEntry, PaginationLabels } from '@hamur/ui-core'
import { getPaginationValueText, getPaginationValues } from '@hamur/ui-core'
import {
  PAGINATION_ELLIPSIS_TEXT,
  getPaginationControlTag,
  getPaginationPageSizes,
  getPaginationPrimitiveModel,
  paginationPrimitive,
  paginationTags,
} from '@hamur/ui-dom/pagination'
import type { PaginationApi, PaginationFocusMode } from '@hamur/ui-dom/pagination'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  instanceContext,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'

const direction: RootCapability = (instance, _options, props) => {
  const rtl = useDirection() === 'rtl'
  holdWrites(instance, () => (instance.api as PaginationApi).setRtl(rtl))
  return { props }
}

export const paginationParts = createParts(paginationPrimitive, paginationTags, direction)

export const usePaginationInstance = () =>
  useRootInstance(instanceContext(paginationPrimitive), 'Pagination')

/** A control part: a link with `getPageHref`, a button otherwise, keyed for the roving group. */
export function usePaginationControl(slot: string, props: object) {
  const instance = usePaginationInstance()
  const own = { ...props, partKey: React.useId() } as UsePartProps
  return usePart(instance, slot, own, getPaginationControlTag(instance.options))
}

type EntrySide = { type?: PaginationEntry['type']; position?: 'start' | 'end' }
export const PaginationEntryContext = React.createContext<EntrySide>({})

/**
 * Groups all parts of the pagination: a navigation landmark of the controls of a paged list.
 * Pages are 1-based.
 * Renders a `<nav>` element.
 */
export const PaginationRoot = paginationParts.Root as React.FC<PaginationRoot.Props>

export interface PaginationRootState {
  /**
   * Whether the pagination is disabled.
   */
  disabled: boolean
}

export interface PaginationRootProps extends Omit<
  BaseUIComponentProps<'nav', PaginationRootState>,
  'defaultValue'
> {
  /**
   * The current page, 1-based. Use when controlled.
   */
  value?: number | undefined
  /**
   * The page when the pagination is initially rendered. Use when uncontrolled.
   * @default 1
   */
  defaultValue?: number | undefined
  /**
   * Event handler called when the page changes. It runs only when the page differs.
   */
  onValueChange?:
    | ((value: number, eventDetails: PaginationRoot.ChangeEventDetails) => void)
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
  /**
   * The number of items per page. Use when controlled.
   */
  pageSize?: number | undefined
  /**
   * The number of items per page when the pagination is initially rendered.
   * @default 10
   */
  defaultPageSize?: number | undefined
  /**
   * Event handler called when the page size changes from `Pagination.PageSize`.
   */
  onPageSizeChange?:
    | ((pageSize: number, eventDetails: PaginationRoot.PageSizeChangeEventDetails) => void)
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
  orientation?: Orientation | undefined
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
}

export type PaginationRootChangeEventReason = Exclude<PaginationChangeReason, 'none'>
export type PaginationRootChangeEventDetails =
  BaseUIChangeEventDetails<PaginationRoot.ChangeEventReason>
export type PaginationRootPageSizeChangeEventReason = 'page-size-change'
export type PaginationRootPageSizeChangeEventDetails =
  BaseUIChangeEventDetails<PaginationRoot.PageSizeChangeEventReason>

export namespace PaginationRoot {
  export type State = PaginationRootState
  export type Props = PaginationRootProps
  export type ChangeEventReason = PaginationRootChangeEventReason
  export type ChangeEventDetails = PaginationRootChangeEventDetails
  export type PageSizeChangeEventReason = PaginationRootPageSizeChangeEventReason
  export type PageSizeChangeEventDetails = PaginationRootPageSizeChangeEventDetails
  export type Labels = PaginationLabels
}

/**
 * Calls its function child once per entry of the page range: a page, or an ellipsis. Entries are
 * keyed by page, so a pressed item keeps its element and focus when the range moves.
 * Doesn't render its own HTML element.
 */
export function PaginationCollection(props: PaginationCollection.Props): React.JSX.Element {
  const model = useSelect(usePaginationInstance(), getPaginationPrimitiveModel)
  return (
    <React.Fragment>
      {model.entries.map((entry, index) => (
        <PaginationEntryContext.Provider key={entry.key} value={entry}>
          {props.children(entry, index)}
        </PaginationEntryContext.Provider>
      ))}
    </React.Fragment>
  )
}

export interface PaginationCollectionProps {
  /**
   * Renders one entry: `{ type: 'page', value, key }` or
   * `{ type: 'ellipsis', position: 'start' | 'end', key }`.
   */
  children: (entry: PaginationEntry, index: number) => React.ReactNode
}

export namespace PaginationCollection {
  export type Props = PaginationCollectionProps
  export type Entry = PaginationEntry
}

const Ellipsis = paginationParts.Ellipsis as React.FC<
  PaginationEllipsis.Props & { position: PaginationEllipsisState['position'] }
>

/**
 * Stands for the pages the range hides, `…` unless it has children. It is hidden from assistive
 * technology.
 * Renders a `<span>` element.
 */
export function PaginationEllipsis(props: PaginationEllipsis.Props) {
  const { children = PAGINATION_ELLIPSIS_TEXT } = props
  const { position } = React.useContext(PaginationEntryContext)
  return (
    <Ellipsis {...props} position={position}>
      {children}
    </Ellipsis>
  )
}

export interface PaginationEllipsisState {
  /**
   * Whether the hidden pages are before or after the current page; unset outside
   * `Pagination.Collection`.
   */
  position: 'start' | 'end' | undefined
}

export interface PaginationEllipsisProps extends BaseUIComponentProps<
  'span',
  PaginationEllipsisState
> {}

export namespace PaginationEllipsis {
  export type State = PaginationEllipsisState
  export type Props = PaginationEllipsisProps
}

const Value = paginationParts.Value as React.FC<BaseUIComponentProps<'span', PaginationValueState>>

/**
 * The current page as text: "Page 3 of 10", or "Page 3" while the number of pages is unknown.
 * Plain text, not a live region.
 * Renders a `<span>` element.
 */
export function PaginationValue(props: PaginationValue.Props) {
  const model = useSelect(usePaginationInstance(), getPaginationPrimitiveModel)
  const { children } = props
  const text =
    typeof children === 'function'
      ? children(getPaginationValues(model))
      : (children ?? getPaginationValueText(model))
  return <Value {...props}>{text}</Value>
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

export interface PaginationValueProps extends Omit<
  BaseUIComponentProps<'span', PaginationValueState>,
  'children'
> {
  /**
   * The text, or a function of the page, the number of pages, the page size and the item range.
   */
  children?: React.ReactNode | ((values: PaginationValueValues) => React.ReactNode) | undefined
}

export namespace PaginationValue {
  export type State = PaginationValueState
  export type Props = PaginationValueProps
  export type Values = PaginationValueValues
}

/**
 * A polite live region that announces the new page, or the new item range when the root has
 * `itemCount`, after each page or page-size change. It is empty on the first render and visually
 * hidden.
 * Renders a `<div>` element.
 */
export const PaginationStatus = paginationParts.Status as React.FC<PaginationStatus.Props>

export interface PaginationStatusState {}

export interface PaginationStatusProps extends BaseUIComponentProps<'div', PaginationStatusState> {}

export namespace PaginationStatus {
  export type State = PaginationStatusState
  export type Props = PaginationStatusProps
}

const PageSize = paginationParts.PageSize as React.FC<PaginationPageSize.Props>

/**
 * Chooses the number of items per page. A change keeps the first item of the current page
 * visible: the page moves with reason `page-size-change`.
 * Renders a `<select>` element with one `<option>` per size, unless it has children.
 */
export function PaginationPageSize(props: PaginationPageSize.Props) {
  const instance = usePaginationInstance()
  const children =
    props.children ??
    getPaginationPageSizes(instance, props.options).map((size) => (
      <option key={size} value={size}>
        {size}
      </option>
    ))
  return <PageSize {...props}>{children}</PageSize>
}

export interface PaginationPageSizeState {
  /**
   * Whether the pagination is disabled.
   */
  disabled: boolean
}

export interface PaginationPageSizeProps extends BaseUIComponentProps<
  'select',
  PaginationPageSizeState
> {
  /**
   * The sizes to choose from. The current page size is added when it is missing.
   * Defaults to `[10, 20, 50, 100]`.
   */
  options?: readonly number[] | undefined
}

export namespace PaginationPageSize {
  export type State = PaginationPageSizeState
  export type Props = PaginationPageSizeProps
}
