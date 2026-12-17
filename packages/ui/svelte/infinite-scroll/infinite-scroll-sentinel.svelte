<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollSentinelProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollSentinelClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: InfiniteScrollSentinelProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Sentinel
  bind:ref
  data-slot="infinite-scroll-sentinel"
  class={cn(infiniteScrollSentinelClassName, className)}
  {...restProps}
/>
