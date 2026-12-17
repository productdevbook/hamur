<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollLoadingProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollLoadingClassName, infiniteScrollLoadingIconClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: InfiniteScrollLoadingProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Loading
  bind:ref
  data-slot="infinite-scroll-loading"
  class={cn(infiniteScrollLoadingClassName, className)}
  {...restProps}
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
  {@render children?.()}
</InfiniteScrollPrimitive.Loading>
