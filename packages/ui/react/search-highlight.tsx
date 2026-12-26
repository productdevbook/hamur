'use client'

import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-react/search-highlight'
import {
  searchHighlightClassName,
  searchHighlightSearchClassName,
  searchHighlightContentClassName,
  searchHighlightCountClassName,
  searchHighlightPreviousClassName,
  searchHighlightNextClassName,
} from '../styles/search-highlight.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SearchHighlight({ className, ...props }: SearchHighlightPrimitive.Root.Props) {
  return (
    <SearchHighlightPrimitive.Root
      data-slot="search-highlight"
      className={cn(searchHighlightClassName, className)}
      {...props}
    />
  )
}

function SearchHighlightSearch({ className, ...props }: SearchHighlightPrimitive.Search.Props) {
  return (
    <SearchHighlightPrimitive.Search
      data-slot="search-highlight-search"
      className={cn(searchHighlightSearchClassName, className)}
      {...props}
    />
  )
}

function SearchHighlightContent({ className, ...props }: SearchHighlightPrimitive.Content.Props) {
  return (
    <SearchHighlightPrimitive.Content
      data-slot="search-highlight-content"
      className={cn(searchHighlightContentClassName, className)}
      {...props}
    />
  )
}

function SearchHighlightCount({ className, ...props }: SearchHighlightPrimitive.Count.Props) {
  return (
    <SearchHighlightPrimitive.Count
      data-slot="search-highlight-count"
      className={cn(searchHighlightCountClassName, className)}
      {...props}
    />
  )
}

function SearchHighlightPrevious({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: SearchHighlightPrimitive.Previous.Props & ButtonVariants) {
  return (
    <SearchHighlightPrimitive.Previous
      data-slot="search-highlight-previous"
      className={cn(buttonVariants({ variant, size }), searchHighlightPreviousClassName, className)}
      {...props}
    />
  )
}

function SearchHighlightNext({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: SearchHighlightPrimitive.Next.Props & ButtonVariants) {
  return (
    <SearchHighlightPrimitive.Next
      data-slot="search-highlight-next"
      className={cn(buttonVariants({ variant, size }), searchHighlightNextClassName, className)}
      {...props}
    />
  )
}

export {
  SearchHighlight,
  SearchHighlightContent,
  SearchHighlightCount,
  SearchHighlightNext,
  SearchHighlightPrevious,
  SearchHighlightSearch,
}
