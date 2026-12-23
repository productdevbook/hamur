<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const part = usePart('search-highlight', 'status', () => ({}), () => ({}), { presence: false })
</script>

{@render children?.()}<Part {part} tag="div" />
