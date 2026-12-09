import {
  For,
  createComponent,
  createMemo,
  createRenderEffect,
  createUniqueId,
  merge,
  omit,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { getPaginationValueText, getPaginationValues } from '@hamur/ui-core'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  PaginationChangeReason,
  PaginationEntry,
  PaginationLabels,
  PaginationPageSizeChangeReason,
} from '@hamur/ui-core'
import {
  PAGINATION_ELLIPSIS_TEXT,
  getPaginationControlTag,
  getPaginationPageSizes,
  getPaginationPrimitiveModel,
  paginationPrimitive,
  paginationTags,
} from '@hamur/ui-dom/pagination'
import type { PaginationApi, PaginationFocusMode } from '@hamur/ui-dom/pagination'
import type { PartProps } from '../internals/Element'
import { createPartContext } from '../internals/context'
import { useDirection } from '../internals/direction'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'

const links = new WeakMap<object, () => boolean>()

// The roving group follows the text direction, and a control follows whether the root has
// `getPageHref` (a callback, which the instance does not track).
const paginationRoot: RootCapability = (instance, options, props) => {
  const dir = useDirection()
  const api = instance.api as PaginationApi
  const write = () => untrack(() => api.setRtl(dir() === 'rtl'))
  write()
  createRenderEffect(dir, write, { defer: true })
  links.set(
    instance,
    createMemo(() => options.getPageHref != null),
  )
  return { props }
}

export const paginationParts = createParts(paginationPrimitive, paginationTags, paginationRoot)

export const usePaginationInstance = () => useRootInstance(paginationPrimitive, 'Pagination')

/**
 * A control part: a link while the root has `getPageHref`, a button otherwise (the element is
 * made again when that changes), keyed for the roving group.
 */
export function usePaginationControl(slot: string, props: object): JSX.Element {
  const instance = usePaginationInstance()
  const link = links.get(instance)!
  const own = withProps(props, { key: { value: createUniqueId(), enumerable: true } })
  return createMemo(() => {
    const tag = getPaginationControlTag({ getPageHref: link() })
    return untrack(() => usePart(instance, slot, own, tag))
  }) as unknown as JSX.Element
}

/** The entry of `Pagination.Collection` that a part renders, so Ellipsis knows its side. */
const entryContext = createPartContext<{ readonly entry: PaginationEntry }>('')

/**
 * Groups all parts of the pagination: a navigation landmark of the controls of a paged list.
 * Pages are 1-based.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationRoot(props: PaginationRootProps): JSX.Element {
  return createComponent(paginationParts.Root, props as never)
}

export interface PaginationRootState {
  /**
   * Whether the pagination is disabled.
   */
  disabled: boolean
}

export type PaginationRootChangeEventReason = Exclude<PaginationChangeReason, 'none'>
export type PaginationRootChangeEventDetails =
  CoreChangeEventDetails<PaginationRootChangeEventReason>
export type PaginationRootPageSizeChangeEventReason = PaginationPageSizeChangeReason
export type PaginationRootPageSizeChangeEventDetails =
  CoreChangeEventDetails<PaginationRootPageSizeChangeEventReason>

export interface PaginationRootProps
  extends
    PartProps<PaginationRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace PaginationRoot {
  export type State = PaginationRootState
  export type Props = PaginationRootProps
  export type ChangeEventReason = PaginationRootChangeEventReason
  export type ChangeEventDetails = PaginationRootChangeEventDetails
  export type PageSizeChangeEventReason = PaginationRootPageSizeChangeEventReason
  export type PageSizeChangeEventDetails = PaginationRootPageSizeChangeEventDetails
  export type Labels = PaginationLabels
}

// Collection

export interface PaginationCollectionProps {
  /**
   * Renders one entry: `{ type: 'page', value, key }` or
   * `{ type: 'ellipsis', position: 'start' | 'end', key }`. Called once per key; the entry of a
   * key never changes, and `index` follows the entry's place in the range.
   */
  children: (entry: PaginationEntry, index: Accessor<number>) => JSX.Element
}

/**
 * Calls its function child once per entry of the page range: a page, or an ellipsis. Entries are
 * keyed by page, so a pressed item keeps its element and focus when the range moves.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationCollection(props: PaginationCollectionProps): JSX.Element {
  const entries = useSelect(
    usePaginationInstance(),
    (state, options) => getPaginationPrimitiveModel(state, options).entries,
  )
  return (
    <For each={entries()} keyed={(entry: PaginationEntry) => entry.key}>
      {(entry: Accessor<PaginationEntry>, index: Accessor<number>) => {
        const value = untrack(entry)
        return (
          <entryContext.Context value={{ entry: value }}>
            {untrack(() => props.children(value, index))}
          </entryContext.Context>
        )
      }}
    </For>
  )
}

export namespace PaginationCollection {
  export type Props = PaginationCollectionProps
  export type Entry = PaginationEntry
}

// Ellipsis

export interface PaginationEllipsisState {
  /**
   * Whether the hidden pages are before or after the current page; unset outside
   * `Pagination.Collection`.
   */
  position: 'start' | 'end' | undefined
}

export interface PaginationEllipsisProps
  extends
    PartProps<PaginationEllipsisState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * Stands for the pages the range hides, `…` unless it has children. It is hidden from assistive
 * technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationEllipsis(props: PaginationEllipsisProps): JSX.Element {
  const entry = entryContext.useOptional()?.entry
  const children = createMemo(() => props.children)
  const own = merge(omit(props, 'children'), {
    position: entry?.type === 'ellipsis' ? entry.position : undefined,
    get children() {
      const child = children()
      return child === undefined ? PAGINATION_ELLIPSIS_TEXT : child
    },
  })
  return createComponent(paginationParts.Ellipsis, own as never)
}

export namespace PaginationEllipsis {
  export type State = PaginationEllipsisState
  export type Props = PaginationEllipsisProps
}

// Value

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

export interface PaginationValueProps
  extends
    Omit<PartProps<PaginationValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text, or a function of the page, the number of pages, the page size and the item range.
   * The function is called once with a live object: each field reads the current value.
   */
  children?: JSX.Element | ((values: PaginationValueValues) => JSX.Element) | undefined
}

/**
 * The current page as text: "Page 3 of 10", or "Page 3" while the number of pages is unknown.
 * Plain text, not a live region.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationValue(props: PaginationValueProps): JSX.Element {
  const model = useSelect(usePaginationInstance(), getPaginationPrimitiveModel)
  const values = createMemo(() => getPaginationValues(model()))
  const view = {} as PaginationValueValues
  for (const key of Object.keys(untrack(values)) as (keyof PaginationValueValues)[]) {
    Object.defineProperty(view, key, { enumerable: true, get: () => values()[key] })
  }
  const children = createMemo(() => props.children)
  const own = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      // A function without parameters is an accessor of JSX, not a function of the values.
      if (typeof child === 'function' && child.length > 0) {
        return untrack(() => (child as (values: PaginationValueValues) => JSX.Element)(view))
      }
      return child === undefined ? getPaginationValueText(model()) : child
    },
  })
  return createComponent(paginationParts.Value, own as never)
}

export namespace PaginationValue {
  export type State = PaginationValueState
  export type Props = PaginationValueProps
  export type Values = PaginationValueValues
}

// Status

export interface PaginationStatusState {}

export interface PaginationStatusProps
  extends
    Omit<PartProps<PaginationStatusState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * A polite live region that announces the new page, or the new item range when the root has
 * `itemCount`, after each page or page-size change. It is empty on the first render and visually
 * hidden.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationStatus(props: PaginationStatusProps): JSX.Element {
  return createComponent(paginationParts.Status, props as never)
}

export namespace PaginationStatus {
  export type State = PaginationStatusState
  export type Props = PaginationStatusProps
}

// PageSize

export interface PaginationPageSizeState {
  /**
   * Whether the pagination is disabled.
   */
  disabled: boolean
}

export interface PaginationPageSizeProps
  extends
    PartProps<PaginationPageSizeState>,
    Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The sizes to choose from. The current page size is added when it is missing.
   * Defaults to `[10, 20, 50, 100]`.
   */
  options?: readonly number[] | undefined
}

// The `selected` attribute, on the server and in the browser: the `value` of the `select` is set
// before its options exist on the first render, and Solid sets `selected` as a property only.
function PageSizeOption(props: { size: number; selected: () => boolean }) {
  let option: HTMLOptionElement | undefined
  createRenderEffect(props.selected, (selected) => {
    option?.toggleAttribute('selected', selected)
  })
  return (
    <option
      ref={(element) => {
        option = element
        option.toggleAttribute('selected', untrack(props.selected))
      }}
      value={props.size}
      {...(isServer ? { selected: props.selected() } : {})}
    >
      {props.size}
    </option>
  )
}

/**
 * Chooses the number of items per page. A change keeps the first item of the current page
 * visible: the page moves with reason `page-size-change`.
 * Renders a `<select>` element with one `<option>` per size, unless it has children.
 *
 * Documentation: [Base UI Pagination](https://base-ui.com/react/components/pagination)
 */
export function PaginationPageSize(props: PaginationPageSizeProps): JSX.Element {
  const instance = usePaginationInstance()
  const pageSize = useSelect(
    instance,
    (state, options) => getPaginationPrimitiveModel(state, options).pageSize,
  )
  const sizes = createMemo(() => {
    pageSize()
    return getPaginationPageSizes(instance, props.options)
  })
  const children = createMemo(() => props.children)
  const own = merge(omit(props, 'children'), {
    // A `select` has no `value` attribute on the server: its options are marked `selected`.
    value: isServer ? null : undefined,
    get children() {
      const child = children()
      if (child !== undefined) return child
      return (
        <For each={sizes()}>
          {(size: number) => <PageSizeOption size={size} selected={() => size === pageSize()} />}
        </For>
      )
    },
  })
  return createComponent(paginationParts.PageSize, own as never)
}

export namespace PaginationPageSize {
  export type State = PaginationPageSizeState
  export type Props = PaginationPageSizeProps
}
