import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  tableOfContentsPrimitive,
} from '@hamur/ui-dom/table-of-contents'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { itemOf } from '../internals/range-group'

export const tableOfContentsItemParts = createParts(
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  undefined,
  itemOf(tableOfContentsPrimitive, 'TableOfContents'),
)

export interface TableOfContentsItemState {
  /**
   * Whether the Link goes to the current section.
   */
  active: boolean
}

/**
 * One section: its Link, and a List of the sections below it.
 * Renders an `<li>` element.
 */
export function TableOfContentsItem(props: TableOfContentsItemProps): JSX.Element {
  return createComponent(tableOfContentsItemParts.Root, props as never)
}

export interface TableOfContentsItemProps
  extends
    PartProps<TableOfContentsItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TableOfContentsItem {
  export type State = TableOfContentsItemState
  export type Props = TableOfContentsItemProps
}

/**
 * The link to a section, `aria-current="location"` while it is the current one. The browser
 * follows it: the page scrolls as its CSS says.
 * Renders an `<a>` element.
 */
export function TableOfContentsLink(props: TableOfContentsLinkProps): JSX.Element {
  return createComponent(tableOfContentsItemParts.Link, props as never)
}

export type TableOfContentsLinkState = TableOfContentsItemState

export interface TableOfContentsLinkProps
  extends
    PartProps<TableOfContentsLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The section the link goes to: `#` and its `id`, or a URL with that fragment, which is followed
   * while it is the current page.
   */
  href: string
}

export namespace TableOfContentsLink {
  export type State = TableOfContentsLinkState
  export type Props = TableOfContentsLinkProps
}
