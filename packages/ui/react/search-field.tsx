'use client'

import type * as React from 'react'
import { SearchField as SearchFieldPrimitive } from '@hamur/ui-react/search-field'
import type { VariantProps } from 'class-variance-authority'
import {
  searchFieldClassName,
  searchFieldClearClassName,
  searchFieldIconClassName,
  searchFieldIconSvgClassName,
  searchFieldInputClassName,
} from '../styles/search-field.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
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
      {...props}
    >
      {children}
    </svg>
  )
}

function SearchField({ className, ...props }: SearchFieldPrimitive.Root.Props) {
  return (
    <SearchFieldPrimitive.Root
      data-slot="search-field"
      className={cn(searchFieldClassName, className)}
      {...props}
    />
  )
}

function SearchFieldInput({ className, ...props }: SearchFieldPrimitive.Input.Props) {
  return (
    <SearchFieldPrimitive.Input
      data-slot="search-field-input"
      className={cn(searchFieldInputClassName, className)}
      {...props}
    />
  )
}

function SearchFieldIcon({ className, children, ...props }: SearchFieldPrimitive.Icon.Props) {
  return (
    <SearchFieldPrimitive.Icon
      data-slot="search-field-icon"
      className={cn(searchFieldIconClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon className={searchFieldIconSvgClassName}>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </SvgIcon>
      )}
    </SearchFieldPrimitive.Icon>
  )
}

function SearchFieldClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: SearchFieldPrimitive.Clear.Props & ButtonVariants) {
  return (
    <SearchFieldPrimitive.Clear
      data-slot="search-field-clear"
      className={cn(buttonVariants({ variant, size }), searchFieldClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </SearchFieldPrimitive.Clear>
  )
}

export { SearchField, SearchFieldClear, SearchFieldIcon, SearchFieldInput }
