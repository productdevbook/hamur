<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { AvailabilityActiveCell } from '@hamur/ui-core'
  import { getAvailabilityGridActiveCell } from '@hamur/ui-dom/availability-grid'
  import { useSelect } from '../internals/primitive.svelte'
  import { useAvailabilityGridInstance } from './availabilityGridParts.svelte'

  let { children }: { children?: Snippet<[cell: AvailabilityActiveCell | null]> | undefined } =
    $props()
  const cell = useSelect(useAvailabilityGridInstance(), getAvailabilityGridActiveCell)
</script>

{#if children}{@render children(cell.value)}{:else}{cell.value?.text ?? ''}{/if}
