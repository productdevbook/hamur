import { Fragment, defineComponent, h, inject, onMounted, provide, watch } from 'vue'
import type { InjectionKey, PropType, SlotsType } from 'vue'
import { getPaginationValueText, getPaginationValues } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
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
import type { PaginationApi } from '@hamur/ui-dom/pagination'
import { warnOnButtonMismatch } from '@hamur/ui-dom/button'
import { useDirection } from '../direction'
import { useBaseUiId } from '../internals'
import { hideLabelling, labelledLife, readLabelling } from '../labelledLife'
import { createParts, injectInstance, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

export interface PaginationRootState {
  /** Whether the pagination is disabled. */
  disabled: boolean
}
export interface PaginationControlState {
  /** Whether the control cannot be used: at its bound, or when the pagination is disabled. */
  disabled: boolean
}
export interface PaginationItemState extends PaginationControlState {
  /** Whether the item is the current page. */
  active: boolean
}
export type PaginationFirstState = PaginationControlState
export type PaginationPreviousState = PaginationControlState
export type PaginationNextState = PaginationControlState
export type PaginationLastState = PaginationControlState
export interface PaginationEllipsisState {
  /** Whether the hidden pages are before or after the current page; unset outside `Collection`. */
  position: 'start' | 'end' | undefined
}
export interface PaginationValueState {}
export interface PaginationStatusState {}
export interface PaginationPageSizeState {
  /** Whether the pagination is disabled. */
  disabled: boolean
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

export type PaginationRootChangeEventReason = Exclude<PaginationChangeReason, 'none'>
export type PaginationRootChangeEventDetails = ChangeEventDetails<PaginationRootChangeEventReason>
export type PaginationRootPageSizeChangeEventReason = PaginationPageSizeChangeReason
export type PaginationRootPageSizeChangeEventDetails =
  ChangeEventDetails<PaginationRootPageSizeChangeEventReason>
export type PaginationRootLabels = PaginationLabels
export type PaginationCollectionEntry = PaginationEntry

export const PaginationRootDataAttributes = { disabled: 'data-disabled' } as const
export const PaginationItemDataAttributes = {
  active: 'data-active',
  disabled: 'data-disabled',
} as const
export const PaginationEllipsisDataAttributes = { position: 'data-position' } as const

/** What the Collection tells the Ellipsis it renders. */
const PaginationEntryKey: InjectionKey<{ readonly entry: PaginationEntry }> =
  Symbol('PaginationEntry')

/**
 * The Root names its landmark with `labels.root` until it has an `aria-label` or
 * `aria-labelledby`; the roving focus follows the text direction. It binds once its controls
 * registered.
 */
const root: RootCapability = {
  props: {},
  late: true,
  setup(instance, _props, attrs) {
    const direction = useDirection()
    return {
      attrs(rest) {
        ;(instance.api as unknown as PaginationApi).setRtl(direction.value === 'rtl')
        return hideLabelling(rest)
      },
      props: (props) => readLabelling(props, attrs),
      after: () => [],
    }
  },
}

/**
 * A default slot is called with the state's own members as before the primitive, and with `{ state }`
 * as the other parts on `createParts`; `extra` adds what the part's slot also takes.
 */
const stateSlot = (slot: unknown): never =>
  (slot &&
    (({ state }: { state: object }) =>
      (slot as (slot: object) => never)({ ...state, state }))) as never

/** The roving key a control registers under, and the name from the author's attributes. */
const controlLife: PartLife = (instance, props, attrs, element, expose) => {
  const key = useBaseUiId().value
  const named = labelledLife()(instance, props, attrs, element, expose)!
  if (process.env.NODE_ENV !== 'production') {
    const check = () => {
      if (getPaginationControlTag(instance.options) === 'button') {
        warnOnButtonMismatch(element(), (props.nativeButton as boolean | undefined) ?? true)
      }
    }
    onMounted(check)
    watch(() => props.nativeButton, check, { flush: 'post' })
  }
  return {
    tag: () => getPaginationControlTag(instance.options),
    attrs: named.attrs,
    props: new Proxy(named.props!, {
      get: (target, name, receiver) =>
        name === 'partKey' ? key : Reflect.get(target, name, receiver),
    }),
    children: stateSlot,
  }
}

/** The Ellipsis says which side its hidden pages are on, from the Collection entry it sits in. */
const ellipsisLife: PartLife = (_instance, props) => {
  const entry = inject(PaginationEntryKey, undefined)
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) => {
        if (name !== 'position') return Reflect.get(target, name, receiver)
        const current = entry?.entry
        return current?.type === 'ellipsis' ? current.position : undefined
      },
    }),
    children: (slot) => (slot ? stateSlot(slot) : ((() => [PAGINATION_ELLIPSIS_TEXT]) as never)),
  }
}

const valueLife: PartLife = (instance) => {
  const model = useOption(instance, getPaginationPrimitiveModel)
  return {
    children: (slot) => (arg) =>
      (slot
        ? (slot as unknown as (values: object) => never)({
            ...getPaginationValues(model.value),
            state: arg.state,
          })
        : getPaginationValueText(model.value)) as never,
  }
}

const pageSizeLife: PartLife = (instance, props, attrs, element, expose) => {
  const model = useOption(instance, getPaginationPrimitiveModel)
  const named = labelledLife()(instance, props, attrs, element, expose)!
  return {
    ...named,
    children: (slot) =>
      slot
        ? stateSlot(slot)
        : () => {
            const { pageSize } = model.value
            return getPaginationPageSizes(
              instance,
              props.options as readonly number[] | undefined,
            ).map((size) =>
              h(
                'option',
                { key: size, value: String(size), selected: size === pageSize },
                String(size),
              ),
            )
          },
  }
}

const parts = createParts(paginationPrimitive, paginationTags, root, {
  item: controlLife,
  first: controlLife,
  previous: controlLife,
  next: controlLife,
  last: controlLife,
  ellipsis: ellipsisLife,
  value: valueLife,
  pageSize: pageSizeLife,
})

type WithSlots<Component, Slots> = Component extends new () => infer Instance
  ? new () => Omit<Instance, '$slots'> & { $slots: Slots }
  : never
type StateSlot<Component, State> = WithSlots<
  Component,
  { default?: (slot: State & { state: State }) => any }
>

/**
 * Groups all parts of the pagination: a navigation landmark of the controls of a paged list.
 * Pages are 1-based. Renders a `<nav>` element.
 */
export const PaginationRoot = parts.Root

const PaginationEntryProvider = /* @__PURE__ */ defineComponent({
  name: 'PaginationEntryProvider',
  props: {
    entry: { type: Object as PropType<PaginationEntry>, required: true },
    index: { type: Number, required: true },
    content: {
      type: Function as PropType<(entry: PaginationEntry, index: number) => any>,
      required: true,
    },
  },
  setup(props) {
    provide(PaginationEntryKey, {
      get entry() {
        return props.entry
      },
    })
    return () => props.content(props.entry, props.index)
  },
})

/**
 * Calls its default slot once per entry of the page range: a page, or an ellipsis. Entries are
 * keyed by page, so a pressed item keeps its element and focus when the range moves. Doesn't
 * render its own HTML element.
 */
export const PaginationCollection = /* @__PURE__ */ defineComponent({
  name: 'PaginationCollection',
  slots: Object as SlotsType<{ default?: (entry: PaginationEntry, index: number) => any }>,
  setup(_props, { slots }) {
    const instance = injectInstance(paginationPrimitive)
    if (!instance) {
      throw new Error(
        'Base UI: PaginationRootContext is missing. Pagination parts must be placed within <Pagination.Root>.',
      )
    }
    const model = useOption(instance, getPaginationPrimitiveModel)
    return () => {
      const content = slots.default
      if (!content) {
        return null
      }
      return h(
        Fragment,
        model.value.entries.map((entry, index) =>
          h(PaginationEntryProvider, { key: entry.key, entry, index, content }),
        ),
      )
    }
  },
})

/**
 * Goes to one page. The item of the current page has `aria-current="page"` and keeps its `href`
 * in link mode. Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export const PaginationItem: StateSlot<typeof parts.Item, PaginationItemState> = parts.Item

/**
 * Goes to the first page. It is `aria-disabled`, not `disabled`, on the first page, so it keeps
 * focus. Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export const PaginationFirst: StateSlot<typeof parts.First, PaginationFirstState> = parts.First

/**
 * Goes to the previous page. It is `aria-disabled`, not `disabled`, on the first page, so it
 * keeps focus. Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export const PaginationPrevious: StateSlot<typeof parts.Previous, PaginationPreviousState> =
  parts.Previous

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus. Renders a `<button>` element, or an `<a>` element when the root has `getPageHref`.
 */
export const PaginationNext: StateSlot<typeof parts.Next, PaginationNextState> = parts.Next

/**
 * Goes to the last page. It is `aria-disabled`, not `disabled`, on the last page, so it keeps
 * focus. Renders nothing while the number of pages is unknown. Renders a `<button>` element, or an
 * `<a>` element when the root has `getPageHref`.
 */
export const PaginationLast: StateSlot<typeof parts.Last, PaginationLastState> = parts.Last

/**
 * Stands for the pages the range hides, `…` unless it has content. It is hidden from assistive
 * technology. Renders a `<span>` element.
 */
export const PaginationEllipsis: StateSlot<typeof parts.Ellipsis, PaginationEllipsisState> =
  parts.Ellipsis

/**
 * The current page as text: "Page 3 of 10", or "Page 3" while the number of pages is unknown.
 * Its default slot takes the page, the number of pages, the page size and the item range.
 * Renders a `<span>` element.
 */
export const PaginationValue: WithSlots<
  typeof parts.Value,
  { default?: (values: PaginationValueValues & { state: PaginationValueState }) => any }
> = parts.Value

/**
 * A polite live region that announces the new page, or the new item range when the root has
 * `itemCount`, after each page or page-size change. Empty on the first render and visually hidden.
 * Renders a `<div>` element.
 */
export const PaginationStatus = parts.Status

/**
 * Chooses the number of items per page. A change keeps the first item of the current page
 * visible: the page moves with reason `page-size-change`. Renders a `<select>` element with one
 * `<option>` per size, unless it has content.
 */
export const PaginationPageSize: StateSlot<typeof parts.PageSize, PaginationPageSizeState> =
  parts.PageSize

export const Pagination = {
  Root: PaginationRoot,
  Collection: PaginationCollection,
  Item: PaginationItem,
  Ellipsis: PaginationEllipsis,
  First: PaginationFirst,
  Previous: PaginationPrevious,
  Next: PaginationNext,
  Last: PaginationLast,
  Value: PaginationValue,
  Status: PaginationStatus,
  PageSize: PaginationPageSize,
}
