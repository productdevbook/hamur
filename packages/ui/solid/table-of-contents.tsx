import { omit } from 'solid-js'
import { TableOfContents as TableOfContentsPrimitive } from '@hamur/ui-solid/table-of-contents'
import {
  type TableOfContentsRootProps,
  type TableOfContentsListProps,
  type TableOfContentsItemProps,
  type TableOfContentsLinkProps,
} from '@hamur/ui-solid/table-of-contents'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
  tableOfContentsLinkClassName,
} from '../styles/table-of-contents.ts'
import { cn } from '../styles/utils.ts'

function TableOfContents(props: TableOfContentsRootProps) {
  const rest = omit(props, 'class')
  return (
    <TableOfContentsPrimitive.Root
      data-slot="table-of-contents"
      class={cn(tableOfContentsClassName, props.class)}
      {...rest}
    />
  )
}

function TableOfContentsList(props: TableOfContentsListProps) {
  const rest = omit(props, 'class')
  return (
    <TableOfContentsPrimitive.List
      data-slot="table-of-contents-list"
      class={cn(tableOfContentsListClassName, props.class)}
      {...rest}
    />
  )
}

function TableOfContentsItem(props: TableOfContentsItemProps) {
  const rest = omit(props, 'class')
  return (
    <TableOfContentsPrimitive.Item
      data-slot="table-of-contents-item"
      class={cn(tableOfContentsItemClassName, props.class)}
      {...rest}
    />
  )
}

function TableOfContentsLink(props: TableOfContentsLinkProps) {
  const rest = omit(props, 'class')
  return (
    <TableOfContentsPrimitive.Link
      data-slot="table-of-contents-item-link"
      class={cn(tableOfContentsLinkClassName, props.class)}
      {...rest}
    />
  )
}

export { TableOfContents, TableOfContentsList, TableOfContentsItem, TableOfContentsLink }
