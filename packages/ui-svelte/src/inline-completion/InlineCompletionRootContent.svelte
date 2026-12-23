<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const status = usePart('inline-completion', 'status', () => ({}), () => ({}), { presence: false })
</script>

{@render children?.()}<Part part={status} tag="span" />
