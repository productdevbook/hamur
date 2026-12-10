import {
  For,
  createComponent,
  createEffect,
  createMemo,
  merge,
  omit,
  untrack,
  useContext,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import {
  BREADCRUMB_ELLIPSIS_TEXT,
  BREADCRUMB_SEPARATOR_TEXT,
  breadcrumbPrimitive,
  breadcrumbTags,
  getBreadcrumbCollectionEntries,
  warnBreadcrumbCollapse,
} from '@hamur/ui-dom/breadcrumb'
import type { PartProps } from '../internals/Element'
import {
  createParts,
  instanceContext,
  usePart,
  usePrimitive,
  useRootInstance,
  useSelect,
} from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

export const breadcrumbParts = createParts(breadcrumbPrimitive, breadcrumbTags)

// The parts but the Collection read nothing of the Root: outside one they keep working, on an
// instance of their own.
const useBreadcrumbInstance = () =>
  useContext(instanceContext(breadcrumbPrimitive)) ?? usePrimitive(breadcrumbPrimitive, () => ({}))
const useBreadcrumbPart = (slot: string, props: object, tag: string) =>
  usePart(useBreadcrumbInstance(), slot, props as UsePartProps, tag)

/**
 * Groups all parts of the breadcrumb: a navigation landmark of the trail of links to the current
 * page, named "Breadcrumb" unless it is given `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbRoot(props: BreadcrumbRootProps): JSX.Element {
  return createComponent(breadcrumbParts.Root, props as never)
}

export interface BreadcrumbRootState {}

export interface BreadcrumbRootProps
  extends
    PartProps<BreadcrumbRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The texts of the breadcrumb: `root`, the landmark's name when it has no `aria-label` or
   * `aria-labelledby` ("Breadcrumb"), and `ellipsis`, the name `Breadcrumb.Collection` gives the
   * trigger around the hidden levels, with `{count}` replaced ("Show hidden levels").
   */
  labels?: Partial<BreadcrumbLabels> | undefined
}

export namespace BreadcrumbRoot {
  export type State = BreadcrumbRootState
  export type Props = BreadcrumbRootProps
  export type Labels = BreadcrumbLabels
}

/**
 * The ordered list of levels, from the root to the current page.
 * Renders an `<ol>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbList(props: BreadcrumbListProps): JSX.Element {
  return useBreadcrumbPart('list', props, 'ol')
}

export interface BreadcrumbListState {}

export interface BreadcrumbListProps
  extends
    PartProps<BreadcrumbListState>,
    Omit<JSX.HTMLAttributes<HTMLOListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BreadcrumbList {
  export type State = BreadcrumbListState
  export type Props = BreadcrumbListProps
}

/**
 * One level of the trail: holds a `Breadcrumb.Link`, a `Breadcrumb.Page`, or the trigger around a
 * `Breadcrumb.Ellipsis`.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbItem(props: BreadcrumbItemProps): JSX.Element {
  return useBreadcrumbPart('item', props, 'li')
}

export interface BreadcrumbItemState {}

export interface BreadcrumbItemProps
  extends
    PartProps<BreadcrumbItemState>,
    Omit<JSX.HTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BreadcrumbItem {
  export type State = BreadcrumbItemState
  export type Props = BreadcrumbItemProps
}

/**
 * A link to a level of the trail. Use `render` for a router's link.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbLink(props: BreadcrumbLinkProps): JSX.Element {
  return useBreadcrumbPart('link', props, 'a')
}

export interface BreadcrumbLinkState {
  /**
   * Whether the link is the current page.
   */
  active: boolean
}

export interface BreadcrumbLinkProps
  extends
    PartProps<BreadcrumbLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the link is the current page: it gets `aria-current="page"` and keeps its `href`. An
   * `aria-current` given to the link wins.
   * @default false
   */
  active?: boolean | undefined
}

export namespace BreadcrumbLink {
  export type State = BreadcrumbLinkState
  export type Props = BreadcrumbLinkProps
}

/**
 * The current page as text, not a link. It is not focusable.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbPage(props: BreadcrumbPageProps): JSX.Element {
  return useBreadcrumbPart('page', props, 'span')
}

export interface BreadcrumbPageState {}

export interface BreadcrumbPageProps
  extends
    PartProps<BreadcrumbPageState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BreadcrumbPage {
  export type State = BreadcrumbPageState
  export type Props = BreadcrumbPageProps
}

/** The part with `text` for children when it is given none. */
function withText(props: object, text: string) {
  const children = createMemo(() => (props as { children?: unknown }).children)
  return merge(omit(props as { children?: unknown }, 'children'), {
    get children() {
      const child = children()
      return child === undefined ? text : child
    },
  })
}

/**
 * The mark between two levels, `/` unless it has children. It is hidden from assistive
 * technology.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbSeparator(props: BreadcrumbSeparatorProps): JSX.Element {
  return useBreadcrumbPart('separator', withText(props, BREADCRUMB_SEPARATOR_TEXT), 'li')
}

export interface BreadcrumbSeparatorState {}

export interface BreadcrumbSeparatorProps
  extends
    PartProps<BreadcrumbSeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BreadcrumbSeparator {
  export type State = BreadcrumbSeparatorState
  export type Props = BreadcrumbSeparatorProps
}

/**
 * Stands for the levels a collapsed trail hides, `…` unless it has children. It is hidden from
 * assistive technology: name the trigger around it with the Collection entry's `label`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbEllipsis(props: BreadcrumbEllipsisProps): JSX.Element {
  return useBreadcrumbPart('ellipsis', withText(props, BREADCRUMB_ELLIPSIS_TEXT), 'span')
}

export interface BreadcrumbEllipsisState {}

export interface BreadcrumbEllipsisProps
  extends
    PartProps<BreadcrumbEllipsisState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BreadcrumbEllipsis {
  export type State = BreadcrumbEllipsisState
  export type Props = BreadcrumbEllipsisProps
}

// The entry a key stands for keeps its type; its fields (`first`, `last`, the hidden levels, the
// label) follow the trail, so the child reads them through getters.
function liveEntry<Item>(entry: Accessor<BreadcrumbEntry<Item>>): BreadcrumbEntry<Item> {
  const live = {} as BreadcrumbEntry<Item>
  for (const key of Object.keys(untrack(entry))) {
    Object.defineProperty(live, key, {
      enumerable: true,
      get: () => (entry() as unknown as Record<string, unknown>)[key],
    })
  }
  return live
}

const selectLabels = (_: unknown, options: { labels?: Partial<BreadcrumbLabels> }) => options.labels

/**
 * Calls its function child once per entry of the trail: each visible level, and one ellipsis
 * entry for the levels a collapsed trail hides.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Breadcrumb](https://base-ui.com/react/components/breadcrumb)
 */
export function BreadcrumbCollection<Item>(props: BreadcrumbCollectionProps<Item>): JSX.Element {
  const instance = useRootInstance(breadcrumbPrimitive, 'Breadcrumb')
  const labels = useSelect(instance, selectLabels)
  const collapse = () => ({
    maxItems: props.maxItems,
    itemsBeforeCollapse: props.itemsBeforeCollapse,
    itemsAfterCollapse: props.itemsAfterCollapse,
  })
  const entries = createMemo(() =>
    getBreadcrumbCollectionEntries({ labels: labels() }, props.items, collapse()),
  )
  if (process.env.NODE_ENV !== 'production') createEffect(collapse, warnBreadcrumbCollapse)
  return (
    <For each={entries()} keyed={(entry: BreadcrumbEntry<Item>) => entry.key}>
      {(entry: Accessor<BreadcrumbEntry<Item>>, index: Accessor<number>) =>
        untrack(() => props.children(liveEntry(entry), index))
      }
    </For>
  )
}

export interface BreadcrumbCollectionProps<Item = unknown> {
  /**
   * The levels of the trail, root first.
   */
  items: readonly Item[]
  /**
   * Collapses the trail when it has more levels than this. Not a total: the kept levels and the
   * ellipsis show. No collapse when not given.
   */
  maxItems?: number | undefined
  /**
   * The levels kept before the ellipsis.
   * @default 1
   */
  itemsBeforeCollapse?: number | undefined
  /**
   * The levels kept after the ellipsis, at least 1, so the last level always shows.
   * @default 1
   */
  itemsAfterCollapse?: number | undefined
  /**
   * Renders one entry: `{ type: 'item', item, index, key, first, last }` or
   * `{ type: 'ellipsis', items, start, end, key, label }`. Called once per key; the entry's fields
   * are getters that follow the trail, and `index` follows the entry's place in it.
   */
  children: (entry: BreadcrumbEntry<Item>, index: Accessor<number>) => JSX.Element
}

export namespace BreadcrumbCollection {
  export type Props<Item = unknown> = BreadcrumbCollectionProps<Item>
  export type Entry<Item = unknown> = BreadcrumbEntry<Item>
}
