import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-solid/infinite-scroll'
import type {
  InfiniteScrollArticleProps,
  InfiniteScrollEndProps,
  InfiniteScrollErrorProps,
  InfiniteScrollFeedProps,
  InfiniteScrollLoadingProps,
  InfiniteScrollRootProps,
  InfiniteScrollSentinelProps,
  InfiniteScrollTriggerProps,
} from '@hamur/ui-solid/infinite-scroll'
import {
  infiniteScrollArticleClassName,
  infiniteScrollClassName,
  infiniteScrollEndClassName,
  infiniteScrollErrorClassName,
  infiniteScrollErrorIconClassName,
  infiniteScrollFeedClassName,
  infiniteScrollLoadingClassName,
  infiniteScrollLoadingIconClassName,
  infiniteScrollSentinelClassName,
  infiniteScrollTriggerClassName,
} from '../styles/infinite-scroll.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function InfiniteScroll(props: InfiniteScrollRootProps) {
  const rest = omit(props, 'class')
  return (
    <InfiniteScrollPrimitive.Root
      data-slot="infinite-scroll"
      class={cn(infiniteScrollClassName, props.class)}
      {...rest}
    />
  )
}

function InfiniteScrollFeed(props: InfiniteScrollFeedProps) {
  const rest = omit(props, 'class')
  return (
    <InfiniteScrollPrimitive.Feed
      data-slot="infinite-scroll-feed"
      class={cn(infiniteScrollFeedClassName, props.class)}
      {...rest}
    />
  )
}

function InfiniteScrollArticle(props: InfiniteScrollArticleProps) {
  const rest = omit(props, 'class')
  return (
    <InfiniteScrollPrimitive.Article
      data-slot="infinite-scroll-article"
      class={cn(infiniteScrollArticleClassName, props.class)}
      {...rest}
    />
  )
}

function InfiniteScrollSentinel(props: InfiniteScrollSentinelProps) {
  const rest = omit(props, 'class')
  return (
    <InfiniteScrollPrimitive.Sentinel
      data-slot="infinite-scroll-sentinel"
      class={cn(infiniteScrollSentinelClassName, props.class)}
      {...rest}
    />
  )
}

function InfiniteScrollTrigger(props: InfiniteScrollTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <InfiniteScrollPrimitive.Trigger
      data-slot="infinite-scroll-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        infiniteScrollTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function InfiniteScrollLoading(props: InfiniteScrollLoadingProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <InfiniteScrollPrimitive.Loading
      data-slot="infinite-scroll-loading"
      class={cn(infiniteScrollLoadingClassName, props.class)}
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
        class={infiniteScrollLoadingIconClassName}
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      {props.children}
    </InfiniteScrollPrimitive.Loading>
  )
}

function InfiniteScrollError(props: InfiniteScrollErrorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <InfiniteScrollPrimitive.Error
      data-slot="infinite-scroll-error"
      class={cn(infiniteScrollErrorClassName, props.class)}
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
        class={infiniteScrollErrorIconClassName}
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      {props.children}
    </InfiniteScrollPrimitive.Error>
  )
}

function InfiniteScrollEnd(props: InfiniteScrollEndProps) {
  const rest = omit(props, 'class')
  return (
    <InfiniteScrollPrimitive.End
      data-slot="infinite-scroll-end"
      class={cn(infiniteScrollEndClassName, props.class)}
      {...rest}
    />
  )
}

export {
  InfiniteScroll,
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
}
