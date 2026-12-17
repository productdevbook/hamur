import { Component, Directive, computed, input } from '@angular/core'
import {
  InfiniteScrollArticle as InfiniteScrollArticlePrimitive,
  InfiniteScrollEnd as InfiniteScrollEndPrimitive,
  InfiniteScrollError as InfiniteScrollErrorPrimitive,
  InfiniteScrollFeed as InfiniteScrollFeedPrimitive,
  InfiniteScrollLoading as InfiniteScrollLoadingPrimitive,
  InfiniteScrollRoot as InfiniteScrollRootPrimitive,
  InfiniteScrollSentinel as InfiniteScrollSentinelPrimitive,
  InfiniteScrollTrigger as InfiniteScrollTriggerPrimitive,
} from '@hamur/ui-angular/infinite-scroll'
import type { VariantProps } from 'class-variance-authority'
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
} from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiInfiniteScroll]',
  hostDirectives: [
    {
      directive: InfiniteScrollRootPrimitive,
      inputs: [
        'hasMore',
        'loading',
        'error',
        'hasMoreStart',
        'loadingStart',
        'errorStart',
        'mode',
        'threshold',
        'maxAutoLoads',
        'itemCount',
        'totalCount',
        'orientation',
        'disabled',
        'labels',
        'actionsRef',
        'onLoadMore',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'infinite-scroll', '[class]': 'computedClass()' },
})
class InfiniteScroll {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(infiniteScrollClassName, this.userClass()))
}

@Directive({
  selector: '[uiInfiniteScrollFeed]',
  hostDirectives: [{ directive: InfiniteScrollFeedPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'infinite-scroll-feed', '[class]': 'computedClass()' },
})
class InfiniteScrollFeed {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(infiniteScrollFeedClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInfiniteScrollArticle]',
  hostDirectives: [
    { directive: InfiniteScrollArticlePrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'infinite-scroll-article', '[class]': 'computedClass()' },
})
class InfiniteScrollArticle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(infiniteScrollArticleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInfiniteScrollSentinel]',
  hostDirectives: [
    { directive: InfiniteScrollSentinelPrimitive, inputs: ['side', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'infinite-scroll-sentinel', '[class]': 'computedClass()' },
})
class InfiniteScrollSentinel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(infiniteScrollSentinelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInfiniteScrollTrigger]',
  hostDirectives: [
    {
      directive: InfiniteScrollTriggerPrimitive,
      inputs: ['side', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'infinite-scroll-trigger', '[class]': 'computedClass()' },
})
class InfiniteScrollTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      infiniteScrollTriggerClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiInfiniteScrollLoading]',
  hostDirectives: [
    { directive: InfiniteScrollLoadingPrimitive, inputs: ['side', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'infinite-scroll-loading', '[class]': 'computedClass()' },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="iconClassName"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
    <ng-content />
  `,
})
class InfiniteScrollLoading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = infiniteScrollLoadingIconClassName
  protected readonly computedClass = computed(() =>
    cn(infiniteScrollLoadingClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiInfiniteScrollError]',
  hostDirectives: [
    { directive: InfiniteScrollErrorPrimitive, inputs: ['side', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'infinite-scroll-error', '[class]': 'computedClass()' },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="iconClassName"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
    <ng-content />
  `,
})
class InfiniteScrollError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = infiniteScrollErrorIconClassName
  protected readonly computedClass = computed(() =>
    cn(infiniteScrollErrorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInfiniteScrollEnd]',
  hostDirectives: [
    { directive: InfiniteScrollEndPrimitive, inputs: ['side', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'infinite-scroll-end', '[class]': 'computedClass()' },
})
class InfiniteScrollEnd {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(infiniteScrollEndClassName, this.userClass()),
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
