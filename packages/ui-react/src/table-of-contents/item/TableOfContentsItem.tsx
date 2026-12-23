'use client'
import type * as React from 'react'
import {
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
  tableOfContentsPrimitive,
} from '@hamur/ui-dom/table-of-contents'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const tableOfContentsItemParts = createParts(
  tableOfContentsItemPrimitive,
  tableOfContentsItemTags,
)
const ItemRoot = tableOfContentsItemParts.Root as React.FC<
  TableOfContentsItem.Props & { root: unknown }
>

/**
 * One section: its Link, and a List of the sections below it.
 * Renders an `<li>` element.
 */
export function TableOfContentsItem(componentProps: TableOfContentsItem.Props) {
  const root = useRootInstance(instanceContext(tableOfContentsPrimitive), 'TableOfContents')
  return <ItemRoot {...componentProps} root={root} />
}

export interface TableOfContentsItemState {
  /**
   * Whether the Link goes to the current section.
   */
  active: boolean
}

export interface TableOfContentsItemProps extends BaseUIComponentProps<
  'li',
  TableOfContentsItemState
> {}

export namespace TableOfContentsItem {
  export type State = TableOfContentsItemState
  export type Props = TableOfContentsItemProps
}

/**
 * The link to a section, `aria-current="location"` while it is the current one. The browser
 * follows it: the page scrolls as its CSS says.
 * Renders an `<a>` element.
 */
export const TableOfContentsLink =
  tableOfContentsItemParts.Link as unknown as React.ForwardRefExoticComponent<
    Omit<TableOfContentsLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
  >

export type TableOfContentsLinkState = TableOfContentsItemState

export interface TableOfContentsLinkProps extends BaseUIComponentProps<
  'a',
  TableOfContentsLinkState
> {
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
