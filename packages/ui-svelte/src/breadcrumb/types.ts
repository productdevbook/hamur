import type { BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import type { Snippet } from 'svelte'
import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type BreadcrumbRootLabels = BreadcrumbLabels

export interface BreadcrumbRootState {}

export interface BreadcrumbRootProps extends PartProps<BreadcrumbRootState> {
  /**
   * The texts of the breadcrumb: `root`, the landmark's name when it has no `aria-label` or
   * `aria-labelledby` ("Breadcrumb"), and `ellipsis`, the name `Breadcrumb.Collection` gives the
   * trigger around the hidden levels, with `{count}` replaced ("Show hidden levels").
   */
  labels?: Partial<BreadcrumbLabels> | undefined
  [attribute: string]: unknown
}

export interface BreadcrumbListState {}

export interface BreadcrumbListProps extends PartProps<BreadcrumbListState> {
  [attribute: string]: unknown
}

export interface BreadcrumbItemState {}

export interface BreadcrumbItemProps extends PartProps<BreadcrumbItemState> {
  [attribute: string]: unknown
}

export interface BreadcrumbLinkState {
  /** Whether the link is the current page. */
  active: boolean
}

export interface BreadcrumbLinkProps
  extends PartProps<BreadcrumbLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  /**
   * Whether the link is the current page: it gets `aria-current="page"` and keeps its `href`. An
   * `aria-current` given to the link wins.
   * @default false
   */
  active?: boolean | undefined
  [attribute: string]: unknown
}

export interface BreadcrumbPageState {}

export interface BreadcrumbPageProps extends PartProps<BreadcrumbPageState> {
  [attribute: string]: unknown
}

export interface BreadcrumbSeparatorState {}

export interface BreadcrumbSeparatorProps extends PartProps<BreadcrumbSeparatorState> {
  [attribute: string]: unknown
}

export interface BreadcrumbEllipsisState {}

export interface BreadcrumbEllipsisProps extends PartProps<BreadcrumbEllipsisState> {
  [attribute: string]: unknown
}

export type BreadcrumbCollectionEntry<Item = unknown> = BreadcrumbEntry<Item>

export interface BreadcrumbCollectionProps<Item = unknown> {
  /** The levels of the trail, root first. */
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
  children: Snippet<[entry: BreadcrumbEntry<Item>, index: number]>
}
