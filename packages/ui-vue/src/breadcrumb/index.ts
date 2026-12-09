import { Fragment, computed, defineComponent, h, onMounted, watch } from 'vue'
import type { PropType, SlotsType } from 'vue'
import type { BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import {
  BREADCRUMB_ELLIPSIS_TEXT,
  BREADCRUMB_SEPARATOR_TEXT,
  breadcrumbPrimitive,
  breadcrumbTags,
  getBreadcrumbCollectionEntries,
  warnBreadcrumbCollapse,
} from '@hamur/ui-dom/breadcrumb'
import { labelledRoot } from '../labelledLife'
import { createBareParts, injectInstance, useOption } from '../primitive'
import type { PartLife } from '../primitive'

export interface BreadcrumbRootState {}
export interface BreadcrumbListState {}
export interface BreadcrumbItemState {}
export interface BreadcrumbLinkState {
  /** Whether the link is the current page. */
  active: boolean
}
export interface BreadcrumbPageState {}
export interface BreadcrumbSeparatorState {}
export interface BreadcrumbEllipsisState {}

export type BreadcrumbRootLabels = BreadcrumbLabels
export type BreadcrumbCollectionEntry<Item = unknown> = BreadcrumbEntry<Item>

export const BreadcrumbLinkDataAttributes = { active: 'data-active' } as const

/** The text a part renders when its default slot is empty. */
const text =
  (value: string): PartLife =>
  () => ({ children: (slot) => slot ?? ((() => [value]) as never) })

const parts = createBareParts(
  breadcrumbPrimitive,
  breadcrumbTags,
  labelledRoot,
  {
    separator: text(BREADCRUMB_SEPARATOR_TEXT),
    ellipsis: text(BREADCRUMB_ELLIPSIS_TEXT),
  },
  true,
)

/**
 * Groups all parts of the breadcrumb: a navigation landmark of the trail of links to the current
 * page, named "Breadcrumb" unless it is given `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export const BreadcrumbRoot = parts.Root

/** The ordered list of levels, from the root to the current page. Renders an `<ol>` element. */
export const BreadcrumbList = parts.List

/**
 * One level of the trail: holds a `Breadcrumb.Link`, a `Breadcrumb.Page`, or the trigger around a
 * `Breadcrumb.Ellipsis`. Renders an `<li>` element.
 */
export const BreadcrumbItem = parts.Item

/** A link to a level of the trail. Use `render` for a router's link. Renders an `<a>` element. */
export const BreadcrumbLink = parts.Link

/** The current page as text, not a link. It is not focusable. Renders a `<span>` element. */
export const BreadcrumbPage = parts.Page

/**
 * The mark between two levels, `/` unless it has a default slot. It is hidden from assistive
 * technology. Renders an `<li>` element.
 */
export const BreadcrumbSeparator = parts.Separator

/**
 * Stands for the levels a collapsed trail hides, `…` unless it has a default slot. It is hidden
 * from assistive technology: name the trigger around it with the Collection entry's `label`.
 * Renders a `<span>` element.
 */
export const BreadcrumbEllipsis = parts.Ellipsis

/**
 * Calls its default slot once per entry of the trail: each visible level, and one ellipsis entry
 * for the levels a collapsed trail hides. Doesn't render its own HTML element.
 */
export const BreadcrumbCollection = /* @__PURE__ */ defineComponent({
  name: 'BreadcrumbCollection',
  props: {
    /** The levels of the trail, root first. */
    items: { type: Array as PropType<readonly unknown[]>, required: true },
    /**
     * Collapses the trail when it has more levels than this. Not a total: the kept levels and the
     * ellipsis show. No collapse when not given.
     */
    maxItems: { type: Number, default: undefined },
    /** The levels kept before the ellipsis. @default 1 */
    itemsBeforeCollapse: {
      type: Number,
      default: 1,
    },
    /** The levels kept after the ellipsis, at least 1, so the last level always shows. @default 1 */
    itemsAfterCollapse: {
      type: Number,
      default: 1,
    },
  },
  slots: Object as SlotsType<{ default?: (entry: BreadcrumbEntry, index: number) => any }>,
  setup(props, { slots }) {
    const instance = injectInstance(breadcrumbPrimitive)
    if (!instance) {
      throw new Error(
        'Base UI: BreadcrumbRootContext is missing. Breadcrumb parts must be placed within <Breadcrumb.Root>.',
      )
    }
    const labels = useOption(instance, (_, options) => options.labels)
    const collapse = () => ({
      maxItems: props.maxItems,
      itemsBeforeCollapse: props.itemsBeforeCollapse,
      itemsAfterCollapse: props.itemsAfterCollapse,
    })
    const entries = computed(() =>
      getBreadcrumbCollectionEntries({ labels: labels.value }, props.items, collapse()),
    )
    onMounted(() => {
      warnBreadcrumbCollapse(collapse())
      watch(
        () => [props.maxItems, props.itemsBeforeCollapse, props.itemsAfterCollapse],
        () => warnBreadcrumbCollapse(collapse()),
        { flush: 'post' },
      )
    })
    return () => {
      const content = slots.default
      if (!content) {
        return null
      }
      return h(
        Fragment,
        entries.value.map((entry, index) => h(Fragment, { key: entry.key }, content(entry, index))),
      )
    }
  },
})

export const Breadcrumb = {
  Root: BreadcrumbRoot,
  List: BreadcrumbList,
  Item: BreadcrumbItem,
  Link: BreadcrumbLink,
  Page: BreadcrumbPage,
  Separator: BreadcrumbSeparator,
  Ellipsis: BreadcrumbEllipsis,
  Collection: BreadcrumbCollection,
}
