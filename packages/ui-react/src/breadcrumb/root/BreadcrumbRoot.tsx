'use client'
import * as React from 'react'
import type { BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import {
  BREADCRUMB_ELLIPSIS_TEXT,
  BREADCRUMB_SEPARATOR_TEXT,
  breadcrumbPrimitive,
  breadcrumbTags,
  getBreadcrumbCollectionEntries,
  warnBreadcrumbCollapse,
} from '@hamur/ui-dom/breadcrumb'
import {
  createParts,
  detachedInstance,
  instanceContext,
  memo,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const Context = instanceContext(breadcrumbPrimitive)
const detached = memo(detachedInstance<typeof breadcrumbPrimitive>)

// Outside a Root a part renders on an instance of its own: only the Collection needs the Root.
const partOf = (slot: Exclude<keyof typeof breadcrumbTags, 'root'>) =>
  function BreadcrumbPart(props: UsePartProps) {
    const instance = React.useContext(Context) ?? detached(breadcrumbPrimitive)
    return usePart(instance, slot, props, breadcrumbTags[slot])
  }

/**
 * Groups all parts of the breadcrumb: a navigation landmark of the trail of links to the current
 * page, named "Breadcrumb" unless it is given `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export const BreadcrumbRoot = createParts(breadcrumbPrimitive, { root: 'nav' })
  .Root as React.FC<BreadcrumbRoot.Props>

/**
 * The ordered list of levels, from the root to the current page.
 * Renders an `<ol>` element.
 */
export const BreadcrumbList = partOf('list') as React.FC<BreadcrumbList.Props>

/**
 * One level of the trail: holds a `Breadcrumb.Link`, a `Breadcrumb.Page`, or the trigger around a
 * `Breadcrumb.Ellipsis`.
 * Renders an `<li>` element.
 */
export const BreadcrumbItem = partOf('item') as React.FC<BreadcrumbItem.Props>

/**
 * A link to a level of the trail. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const BreadcrumbLink = partOf('link') as React.FC<BreadcrumbLink.Props>

/**
 * The current page as text, not a link. It is not focusable.
 * Renders a `<span>` element.
 */
export const BreadcrumbPage = partOf('page') as React.FC<BreadcrumbPage.Props>

const Separator = partOf('separator') as React.FC<BreadcrumbSeparator.Props>

/**
 * The mark between two levels, `/` unless it has children. It is hidden from assistive
 * technology.
 * Renders an `<li>` element.
 */
export function BreadcrumbSeparator(props: BreadcrumbSeparator.Props) {
  const { children = BREADCRUMB_SEPARATOR_TEXT } = props
  return <Separator {...props}>{children}</Separator>
}

const Ellipsis = partOf('ellipsis') as React.FC<BreadcrumbEllipsis.Props>

/**
 * Stands for the levels a collapsed trail hides, `…` unless it has children. It is hidden from
 * assistive technology: name the trigger around it with the Collection entry's `label`.
 * Renders a `<span>` element.
 */
export function BreadcrumbEllipsis(props: BreadcrumbEllipsis.Props) {
  const { children = BREADCRUMB_ELLIPSIS_TEXT } = props
  return <Ellipsis {...props}>{children}</Ellipsis>
}

const selectLabels = (_: unknown, options: { labels?: Partial<BreadcrumbLabels> }) => options.labels

/**
 * Calls its function child once per entry of the trail: each visible level, and one ellipsis
 * entry for the levels a collapsed trail hides.
 * Doesn't render its own HTML element.
 */
export function BreadcrumbCollection<Item>(
  props: BreadcrumbCollection.Props<Item>,
): React.JSX.Element {
  const { items, maxItems, itemsBeforeCollapse, itemsAfterCollapse, children } = props
  const instance = useRootInstance(Context, 'Breadcrumb')
  const labels = useSelect(instance, selectLabels)
  const collapse = { maxItems, itemsBeforeCollapse, itemsAfterCollapse }
  React.useEffect(
    () => warnBreadcrumbCollapse({ maxItems, itemsBeforeCollapse, itemsAfterCollapse }),
    [maxItems, itemsBeforeCollapse, itemsAfterCollapse],
  )
  return (
    <React.Fragment>
      {getBreadcrumbCollectionEntries({ labels }, items, collapse).map((entry, index) => (
        <React.Fragment key={entry.key}>{children(entry, index)}</React.Fragment>
      ))}
    </React.Fragment>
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
   * `{ type: 'ellipsis', items, start, end, key, label }`.
   */
  children: (entry: BreadcrumbEntry<Item>, index: number) => React.ReactNode
}

export namespace BreadcrumbCollection {
  export type Props<Item = unknown> = BreadcrumbCollectionProps<Item>
  export type Entry<Item = unknown> = BreadcrumbEntry<Item>
}

export interface BreadcrumbRootState {}

export interface BreadcrumbRootProps extends BaseUIComponentProps<'nav', BreadcrumbRootState> {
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

export interface BreadcrumbListState {}

export interface BreadcrumbListProps extends BaseUIComponentProps<'ol', BreadcrumbListState> {}

export namespace BreadcrumbList {
  export type State = BreadcrumbListState
  export type Props = BreadcrumbListProps
}

export interface BreadcrumbItemState {}

export interface BreadcrumbItemProps extends BaseUIComponentProps<'li', BreadcrumbItemState> {}

export namespace BreadcrumbItem {
  export type State = BreadcrumbItemState
  export type Props = BreadcrumbItemProps
}

export interface BreadcrumbLinkState {
  /**
   * Whether the link is the current page.
   */
  active: boolean
}

export interface BreadcrumbLinkProps extends BaseUIComponentProps<'a', BreadcrumbLinkState> {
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

export interface BreadcrumbPageState {}

export interface BreadcrumbPageProps extends BaseUIComponentProps<'span', BreadcrumbPageState> {}

export namespace BreadcrumbPage {
  export type State = BreadcrumbPageState
  export type Props = BreadcrumbPageProps
}

export interface BreadcrumbSeparatorState {}

export interface BreadcrumbSeparatorProps extends BaseUIComponentProps<
  'li',
  BreadcrumbSeparatorState
> {}

export namespace BreadcrumbSeparator {
  export type State = BreadcrumbSeparatorState
  export type Props = BreadcrumbSeparatorProps
}

export interface BreadcrumbEllipsisState {}

export interface BreadcrumbEllipsisProps extends BaseUIComponentProps<
  'span',
  BreadcrumbEllipsisState
> {}

export namespace BreadcrumbEllipsis {
  export type State = BreadcrumbEllipsisState
  export type Props = BreadcrumbEllipsisProps
}
