<script lang="ts">
  import { getMarqueeCopies } from '@hamur/ui-dom/marquee'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import MarqueeContentElement from './MarqueeContentElement.svelte'
  import { useMarqueeOutside } from './marqueeParts.svelte'
  import type { MarqueeContentProps } from './types'

  let {
    ref = $bindable(null),
    ...rest
  }: MarqueeContentProps & { ref?: HTMLDivElement | null | undefined } = $props()
  useMarqueeOutside()
  const copies = useSelect(useInstance('marquee')!, getMarqueeCopies)
  const indexes = $derived(Array.from({ length: copies.value }, (_, index) => index + 1))
</script>

<MarqueeContentElement index={0} bind:ref {...rest} />{#each indexes as index (index)}<MarqueeContentElement
    {index}
    {...rest}
  />{/each}
