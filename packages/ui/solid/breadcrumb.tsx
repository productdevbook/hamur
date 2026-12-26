import { omit } from 'solid-js'
import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-solid/breadcrumb'
import type {
  BreadcrumbEllipsisProps,
  BreadcrumbItemProps,
  BreadcrumbLinkProps,
  BreadcrumbListProps,
  BreadcrumbPageProps,
  BreadcrumbRootProps,
  BreadcrumbSeparatorProps,
} from '@hamur/ui-solid/breadcrumb'
import {
  breadcrumbEllipsisClassName,
  breadcrumbEllipsisLabelClassName,
  breadcrumbItemClassName,
  breadcrumbLinkClassName,
  breadcrumbListClassName,
  breadcrumbPageClassName,
  breadcrumbSeparatorClassName,
  breadcrumbSeparatorIconClassName,
} from '../styles/breadcrumb.ts'
import { cn } from '../styles/utils.ts'

function Breadcrumb(props: BreadcrumbRootProps) {
  const rest = omit(props, 'class')
  return (
    <BreadcrumbPrimitive.Root
      aria-label="breadcrumb"
      data-slot="breadcrumb"
      class={cn(props.class)}
      {...rest}
    />
  )
}

function BreadcrumbList(props: BreadcrumbListProps) {
  const rest = omit(props, 'class')
  return (
    <BreadcrumbPrimitive.List
      data-slot="breadcrumb-list"
      class={cn(breadcrumbListClassName, props.class)}
      {...rest}
    />
  )
}

function BreadcrumbItem(props: BreadcrumbItemProps) {
  const rest = omit(props, 'class')
  return (
    <BreadcrumbPrimitive.Item
      data-slot="breadcrumb-item"
      class={cn(breadcrumbItemClassName, props.class)}
      {...rest}
    />
  )
}

function BreadcrumbLink(props: BreadcrumbLinkProps) {
  const rest = omit(props, 'class')
  return (
    <BreadcrumbPrimitive.Link
      data-slot="breadcrumb-link"
      class={cn(breadcrumbLinkClassName, props.class)}
      {...rest}
    />
  )
}

function BreadcrumbPage(props: BreadcrumbPageProps) {
  const rest = omit(props, 'class')
  return (
    <BreadcrumbPrimitive.Page
      data-slot="breadcrumb-page"
      class={cn(breadcrumbPageClassName, props.class)}
      {...rest}
    />
  )
}

// shadcn's `IconPlaceholder`s (lucide `ChevronRightIcon`, `MoreHorizontalIcon`) as inline SVGs,
// so the item needs no icon library.
function ChevronRightIcon(props: { class?: string }) {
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
      class={props.class}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function MoreHorizontalIcon() {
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
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  )
}

function BreadcrumbSeparator(props: BreadcrumbSeparatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <BreadcrumbPrimitive.Separator
      data-slot="breadcrumb-separator"
      role="presentation"
      class={cn(breadcrumbSeparatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? <ChevronRightIcon class={breadcrumbSeparatorIconClassName} />}
    </BreadcrumbPrimitive.Separator>
  )
}

function BreadcrumbEllipsis(props: BreadcrumbEllipsisProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <BreadcrumbPrimitive.Ellipsis
      data-slot="breadcrumb-ellipsis"
      role="presentation"
      class={cn(breadcrumbEllipsisClassName, props.class)}
      {...rest}
    >
      <MoreHorizontalIcon />
      <span class={breadcrumbEllipsisLabelClassName}>More</span>
    </BreadcrumbPrimitive.Ellipsis>
  )
}

const BreadcrumbCollection = BreadcrumbPrimitive.Collection

export {
  BreadcrumbCollection,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
}
