<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { MarqueeContentProps } from './types'

  let {
    index,
    ref = $bindable(null),
    ...rest
  }: MarqueeContentProps & { index: number; ref?: HTMLDivElement | null | undefined } = $props()
  const part = usePart('marquee', 'content', () => ({ index }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

<Part {part} tag="div" />
