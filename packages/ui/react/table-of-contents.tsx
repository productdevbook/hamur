'use client'

import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-react/table-of-contents'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
  tableOfContentsLinkClassName,
} from '../styles/table-of-contents.ts'
import { cn } from '../styles/utils.ts'

function TableOfContents({ className, ...props }: TableOfContentsPrimitive.Root.Props) {
  return (
    <TableOfContentsPrimitive.Root
      data-slot="table-of-contents"
      className={
        typeof className === 'function'
          ? (state) => cn(tableOfContentsClassName, className(state))
          : cn(tableOfContentsClassName, className)
      }
      {...props}
    />
  )
}

function TableOfContentsList({ className, ...props }: TableOfContentsPrimitive.List.Props) {
  return (
    <TableOfContentsPrimitive.List
      data-slot="table-of-contents-list"
      className={
        typeof className === 'function'
          ? (state) => cn(tableOfContentsListClassName, className(state))
          : cn(tableOfContentsListClassName, className)
      }
      {...props}
    />
  )
}

function TableOfContentsItem({ className, ...props }: TableOfContentsPrimitive.Item.Props) {
  return (
    <TableOfContentsPrimitive.Item
      data-slot="table-of-contents-item"
      className={
        typeof className === 'function'
          ? (state) => cn(tableOfContentsItemClassName, className(state))
          : cn(tableOfContentsItemClassName, className)
      }
      {...props}
    />
  )
}

function TableOfContentsLink({ className, ...props }: TableOfContentsPrimitive.Link.Props) {
  return (
    <TableOfContentsPrimitive.Link
      data-slot="table-of-contents-item-link"
      className={
        typeof className === 'function'
          ? (state) => cn(tableOfContentsLinkClassName, className(state))
          : cn(tableOfContentsLinkClassName, className)
      }
      {...props}
    />
  )
}

export { TableOfContents, TableOfContentsList, TableOfContentsItem, TableOfContentsLink }
