<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCarouselPages } from '@hamur/ui-dom/carousel'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { CarouselTabListPage } from './types'

  let { children }: { children?: Snippet<[pages: readonly CarouselTabListPage[]]> | undefined } =
    $props()
  const instance = useInstance('carousel')!
  const model = useSelect(instance, getCarouselPages)
  const pages = $derived(
    model.value.map((page) => ({ index: page.index, start: page.start, end: page.end })),
  )
</script>

{@render children?.(pages)}
