<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    InfiniteScroll as InfiniteScrollPrimitive,
    type InfiniteScrollArticleProps,
  } from '@hamur/ui-svelte/infinite-scroll'
  import { infiniteScrollArticleClassName } from '../../styles/infinite-scroll.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: InfiniteScrollArticleProps & { class?: ClassValue } = $props()
</script>

<InfiniteScrollPrimitive.Article
  bind:ref
  data-slot="infinite-scroll-article"
  class={cn(infiniteScrollArticleClassName, className)}
  {...restProps}
/>
