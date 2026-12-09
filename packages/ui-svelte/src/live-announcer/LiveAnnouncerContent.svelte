<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let ignored: { children?: Snippet | undefined } = $props()
  const polite = usePart('live-announcer', 'polite', () => ({}), () => ({}))
  const assertive = usePart('live-announcer', 'assertive', () => ({}), () => ({}))
</script>

<Part part={polite} tag="div" /><Part part={assertive} tag="div" />
