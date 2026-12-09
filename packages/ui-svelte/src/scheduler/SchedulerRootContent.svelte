<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  /** The Root's children, then its status region. */
  let { children }: { children?: Snippet | undefined } = $props()

  const status = usePart('scheduler', 'status', () => ({}), () => ({}), { presence: false })
</script>

{@render children?.()}<Part part={status} tag="div" />
