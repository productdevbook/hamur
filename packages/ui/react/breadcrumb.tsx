'use client'

import { Breadcrumb as BreadcrumbPrimitive } from '@hamur/ui-react/breadcrumb'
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

function Breadcrumb({ className, ...props }: BreadcrumbPrimitive.Root.Props) {
  return (
    <BreadcrumbPrimitive.Root
      aria-label="breadcrumb"
      data-slot="breadcrumb"
      className={cn(className)}
      {...props}
    />
  )
}

function BreadcrumbList({ className, ...props }: BreadcrumbPrimitive.List.Props) {
  return (
    <BreadcrumbPrimitive.List
      data-slot="breadcrumb-list"
      className={cn(breadcrumbListClassName, className)}
      {...props}
    />
  )
}

function BreadcrumbItem({ className, ...props }: BreadcrumbPrimitive.Item.Props) {
  return (
    <BreadcrumbPrimitive.Item
      data-slot="breadcrumb-item"
      className={cn(breadcrumbItemClassName, className)}
      {...props}
    />
  )
}

function BreadcrumbLink({ className, ...props }: BreadcrumbPrimitive.Link.Props) {
  return (
    <BreadcrumbPrimitive.Link
      data-slot="breadcrumb-link"
      className={cn(breadcrumbLinkClassName, className)}
      {...props}
    />
  )
}

function BreadcrumbPage({ className, ...props }: BreadcrumbPrimitive.Page.Props) {
  return (
    <BreadcrumbPrimitive.Page
      data-slot="breadcrumb-page"
      className={cn(breadcrumbPageClassName, className)}
      {...props}
    />
  )
}

// shadcn's `IconPlaceholder`s (lucide `ChevronRightIcon`, `MoreHorizontalIcon`) as inline SVGs,
// so the item needs no icon library.
function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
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
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  )
}

function BreadcrumbSeparator({
  children,
  className,
  ...props
}: BreadcrumbPrimitive.Separator.Props) {
  return (
    <BreadcrumbPrimitive.Separator
      data-slot="breadcrumb-separator"
      role="presentation"
      className={cn(breadcrumbSeparatorClassName, className)}
      {...props}
    >
      {children ?? <ChevronRightIcon className={breadcrumbSeparatorIconClassName} />}
    </BreadcrumbPrimitive.Separator>
  )
}

function BreadcrumbEllipsis({ className, ...props }: BreadcrumbPrimitive.Ellipsis.Props) {
  return (
    <BreadcrumbPrimitive.Ellipsis
      data-slot="breadcrumb-ellipsis"
      role="presentation"
      className={cn(breadcrumbEllipsisClassName, className)}
      {...props}
    >
      <MoreHorizontalIcon />
      <span className={breadcrumbEllipsisLabelClassName}>More</span>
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
