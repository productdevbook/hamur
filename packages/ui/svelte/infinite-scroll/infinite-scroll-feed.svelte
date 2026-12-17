<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollFeedProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollFeedClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: InfiniteScrollFeedProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Feed
  bind:ref
  data-slot="infinite-scroll-feed"
  class={cn(infiniteScrollFeedClassName, className)}
  {...restProps}
/>
