<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollRootProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: InfiniteScrollRootProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Root
  bind:ref
  data-slot="infinite-scroll"
  class={cn(infiniteScrollClassName, className)}
  {...restProps}
/>
