<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import DateFieldSegment from './DateFieldSegment.svelte'
  import { selectSegments, useSegmentFieldInstance } from './segmentFieldParts.svelte'
  import type { DateFieldInputData } from './types'

  let { children }: { children?: Snippet<[data: DateFieldInputData]> | undefined } = $props()
  const segments = useSelect(useSegmentFieldInstance(), selectSegments)
</script>

{#if children}{@render children({ segments: segments.value })}{:else}{#each segments.value as segment (segment.index)}<DateFieldSegment {segment} />{/each}{/if}
