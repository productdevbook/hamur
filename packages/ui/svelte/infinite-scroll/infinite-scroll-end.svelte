<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollEndProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollEndClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: InfiniteScrollEndProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.End
  bind:ref
  data-slot="infinite-scroll-end"
  class={cn(infiniteScrollEndClassName, className)}
  {...restProps}
/>
