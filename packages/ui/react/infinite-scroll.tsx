'use client'

import type { VariantProps } from 'class-variance-authority'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-react/infinite-scroll'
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

function InfiniteScroll({ className, ...props }: InfiniteScrollPrimitive.Root.Props) {
  return (
    <InfiniteScrollPrimitive.Root
      data-slot="infinite-scroll"
      className={cn(infiniteScrollClassName, className)}
      {...props}
    />
  )
}

function InfiniteScrollFeed({ className, ...props }: InfiniteScrollPrimitive.Feed.Props) {
  return (
    <InfiniteScrollPrimitive.Feed
      data-slot="infinite-scroll-feed"
      className={cn(infiniteScrollFeedClassName, className)}
      {...props}
    />
  )
}

function InfiniteScrollArticle({ className, ...props }: InfiniteScrollPrimitive.Article.Props) {
  return (
    <InfiniteScrollPrimitive.Article
      data-slot="infinite-scroll-article"
      className={cn(infiniteScrollArticleClassName, className)}
      {...props}
    />
  )
}

function InfiniteScrollSentinel({ className, ...props }: InfiniteScrollPrimitive.Sentinel.Props) {
  return (
    <InfiniteScrollPrimitive.Sentinel
      data-slot="infinite-scroll-sentinel"
      className={cn(infiniteScrollSentinelClassName, className)}
      {...props}
    />
  )
}

function InfiniteScrollTrigger({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: InfiniteScrollPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <InfiniteScrollPrimitive.Trigger
      data-slot="infinite-scroll-trigger"
      className={cn(buttonVariants({ variant, size }), infiniteScrollTriggerClassName, className)}
      {...props}
    />
  )
}

function InfiniteScrollLoading({
  className,
  children,
  ...props
}: InfiniteScrollPrimitive.Loading.Props) {
  return (
    <InfiniteScrollPrimitive.Loading
      data-slot="infinite-scroll-loading"
      className={cn(infiniteScrollLoadingClassName, className)}
      {...props}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={infiniteScrollLoadingIconClassName}
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      {children}
    </InfiniteScrollPrimitive.Loading>
  )
}

function InfiniteScrollError({
  className,
  children,
  ...props
}: InfiniteScrollPrimitive.Error.Props) {
  return (
    <InfiniteScrollPrimitive.Error
      data-slot="infinite-scroll-error"
      className={cn(infiniteScrollErrorClassName, className)}
      {...props}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={infiniteScrollErrorIconClassName}
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      {children}
    </InfiniteScrollPrimitive.Error>
  )
}

function InfiniteScrollEnd({ className, ...props }: InfiniteScrollPrimitive.End.Props) {
  return (
    <InfiniteScrollPrimitive.End
      data-slot="infinite-scroll-end"
      className={cn(infiniteScrollEndClassName, className)}
      {...props}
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
