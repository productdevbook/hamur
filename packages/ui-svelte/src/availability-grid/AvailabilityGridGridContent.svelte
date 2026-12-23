<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { AvailabilityGridLayout } from '@hamur/ui-core'
  import { getAvailabilityGridData } from '@hamur/ui-dom/availability-grid'
  import { useSelect } from '../internals/primitive.svelte'
  import { useAvailabilityGridInstance } from './availabilityGridParts.svelte'

  let { children }: { children?: Snippet<[layout: AvailabilityGridLayout]> | undefined } = $props()
  const layout = useSelect(useAvailabilityGridInstance(), getAvailabilityGridData)
</script>

{@render children?.(layout.value)}
