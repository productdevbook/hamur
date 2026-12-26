import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import {
  paginationClassName,
  paginationContentClassName,
  paginationEllipsisClassName,
  paginationEllipsisLabelClassName,
  paginationIconClassName,
  paginationLabelClassName,
  paginationNextClassName,
  paginationPreviousClassName,
} from '../styles/pagination.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

function Pagination(props: ComponentProps<'nav'>) {
  const rest = omit(props, 'class')
  return (
    <nav
      role="navigation"
      aria-label="pagination"
      data-slot="pagination"
      class={cn(paginationClassName, props.class)}
      {...rest}
    />
  )
}

function PaginationContent(props: ComponentProps<'ul'>) {
  const rest = omit(props, 'class')
  return (
    <ul
      data-slot="pagination-content"
      class={cn(paginationContentClassName, props.class)}
      {...rest}
    />
  )
}

function PaginationItem(props: ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />
}

type PaginationLinkProps = {
  isActive?: boolean
} & Pick<ComponentProps<typeof Button>, 'size'> &
  ComponentProps<'a'>

function PaginationLink(props: PaginationLinkProps) {
  const rest = omit(props, 'class', 'isActive', 'size')
  // The link's attributes go to the Base UI Button, which merges them (handlers chained) into the
  // props of `render`, as React's `render` element props are merged; the link's own `data-slot`
  // comes after them, so it wins over the Button's. They are typed for an `<a>`, whose handlers
  // TypeScript does not take for a `<button>`'s, hence the cast. `data-active` is written as text,
  // as React writes it (`"true"`, `"false"`); Solid would write `true` as an empty attribute.
  return (
    <Button
      variant={props.isActive ? 'outline' : 'ghost'}
      size={props.size ?? 'icon'}
      class={cn(props.class)}
      nativeButton={false}
      {...(rest as ComponentProps<typeof Button>)}
      render={(buttonProps) => (
        <a
          {...buttonProps}
          aria-current={props.isActive ? 'page' : undefined}
          data-slot="pagination-link"
          data-active={props.isActive === undefined ? undefined : String(props.isActive)}
        />
      )}
    />
  )
}

// shadcn's `IconPlaceholder`s (lucide `ChevronLeftIcon`, `ChevronRightIcon`,
// `MoreHorizontalIcon`) as inline SVGs, so the item needs no icon library.
function ChevronIcon(props: { direction: 'left' | 'right' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon={props.direction === 'left' ? 'inline-start' : 'inline-end'}
      class={paginationIconClassName}
    >
      <path d={props.direction === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
    </svg>
  )
}

function PaginationPrevious(props: ComponentProps<typeof PaginationLink> & { text?: string }) {
  const rest = omit(props, 'class', 'text')
  return (
    <PaginationLink
      aria-label="Go to previous page"
      size="default"
      class={cn(paginationPreviousClassName, props.class)}
      {...rest}
    >
      <ChevronIcon direction="left" />
      <span class={paginationLabelClassName}>{props.text ?? 'Previous'}</span>
    </PaginationLink>
  )
}

function PaginationNext(props: ComponentProps<typeof PaginationLink> & { text?: string }) {
  const rest = omit(props, 'class', 'text')
  return (
    <PaginationLink
      aria-label="Go to next page"
      size="default"
      class={cn(paginationNextClassName, props.class)}
      {...rest}
    >
      <span class={paginationLabelClassName}>{props.text ?? 'Next'}</span>
      <ChevronIcon direction="right" />
    </PaginationLink>
  )
}

function PaginationEllipsis(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      class={cn(paginationEllipsisClassName, props.class)}
      {...rest}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
        <circle cx="5" cy="12" r="1" />
      </svg>
      <span class={paginationEllipsisLabelClassName}>More pages</span>
    </span>
  )
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}

export { Pagination as PaginationController } from '@hamur/ui-solid/pagination'
