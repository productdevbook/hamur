import {
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  tableOfContentsPrimitive,
  tableOfContentsTags,
} from '@hamur/ui-dom/table-of-contents'
import type {
  TableOfContentsChangeDetails,
  TableOfContentsChangeReason,
} from '@hamur/ui-dom/table-of-contents'
import { labelledRoot } from '../labelledLife'
import { createBareParts, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'

export interface TableOfContentsRootState {
  /** The `id` of the current section, or `null`. */
  value: string | null
}
export interface TableOfContentsListState {}
export interface TableOfContentsItemState {
  /** Whether the Link goes to the current section. */
  active: boolean
}
export type TableOfContentsLinkState = TableOfContentsItemState
export type TableOfContentsRootChangeEventDetails = TableOfContentsChangeDetails
export type TableOfContentsRootChangeEventReason = TableOfContentsChangeReason

/** The item is given its root's instance. */
const item: RootCapability = {
  props: {},
  before() {
    const root = injectInstance(tableOfContentsPrimitive)
    if (!root) {
      throw new Error(
        'Base UI: TableOfContentsRootContext is missing. TableOfContents parts must be placed within <TableOfContents.Root>.',
      )
    }
    return () => ({ root })
  },
  setup: () => ({ attrs: (rest) => rest, after: () => [] }),
}

const rootParts = createBareParts(tableOfContentsPrimitive, tableOfContentsTags, labelledRoot)
const itemParts = createBareParts(tableOfContentsItemPrimitive, tableOfContentsItemTags, item)

/**
 * The navigation landmark with the links to the sections of the page. It follows the scroll, and
 * keeps the current Link in view when it scrolls itself.
 * Renders a `<nav>` element.
 */
export const TableOfContentsRoot = rootParts.Root

/**
 * A list of Items. One inside an Item holds the sections below its own.
 * Renders a `<ul>` element.
 */
export const TableOfContentsList = rootParts.List

/**
 * One section: its Link, and a List of the sections below it.
 * Renders an `<li>` element.
 */
export const TableOfContentsItem = itemParts.Root

/**
 * The link to a section, `aria-current="location"` while it is the current one. The browser
 * follows it: the page scrolls as its CSS says.
 * Renders an `<a>` element.
 */
export const TableOfContentsLink = itemParts.Link

export const TableOfContents = {
  Root: TableOfContentsRoot,
  List: TableOfContentsList,
  Item: TableOfContentsItem,
  Link: TableOfContentsLink,
}
