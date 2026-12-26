import { omit } from 'solid-js'
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-solid/search-highlight'
import type {
  SearchHighlightRootProps,
  SearchHighlightSearchProps,
  SearchHighlightContentProps,
  SearchHighlightCountProps,
  SearchHighlightPreviousProps,
  SearchHighlightNextProps,
} from '@hamur/ui-solid/search-highlight'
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

function SearchHighlight(props: SearchHighlightRootProps) {
  const rest = omit(props, 'class')
  return (
    <SearchHighlightPrimitive.Root
      data-slot="search-highlight"
      class={cn(searchHighlightClassName, props.class)}
      {...rest}
    />
  )
}

function SearchHighlightSearch(props: SearchHighlightSearchProps) {
  const rest = omit(props, 'class')
  return (
    <SearchHighlightPrimitive.Search
      data-slot="search-highlight-search"
      class={cn(searchHighlightSearchClassName, props.class)}
      {...rest}
    />
  )
}

function SearchHighlightContent(props: SearchHighlightContentProps) {
  const rest = omit(props, 'class')
  return (
    <SearchHighlightPrimitive.Content
      data-slot="search-highlight-content"
      class={cn(searchHighlightContentClassName, props.class)}
      {...rest}
    />
  )
}

function SearchHighlightCount(props: SearchHighlightCountProps) {
  const rest = omit(props, 'class')
  return (
    <SearchHighlightPrimitive.Count
      data-slot="search-highlight-count"
      class={cn(searchHighlightCountClassName, props.class)}
      {...rest}
    />
  )
}

function SearchHighlightPrevious(props: SearchHighlightPreviousProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SearchHighlightPrimitive.Previous
      data-slot="search-highlight-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        searchHighlightPreviousClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function SearchHighlightNext(props: SearchHighlightNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SearchHighlightPrimitive.Next
      data-slot="search-highlight-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        searchHighlightNextClassName,
        props.class,
      )}
      {...rest}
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
