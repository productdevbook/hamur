<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getAvailabilityGridLevelText } from '@hamur/ui-dom/availability-grid'
  import { useSelect } from '../internals/primitive.svelte'
  import {
    selectAvailabilityGridModel,
    useAvailabilityGridInstance,
  } from './availabilityGridParts.svelte'

  let { children, level }: { children?: Snippet | undefined; level?: number | undefined } = $props()
  const instance = useAvailabilityGridInstance()
  const model = useSelect(instance, selectAvailabilityGridModel)
  const text = $derived.by(() => {
    void model.value
    return getAvailabilityGridLevelText(instance.state, instance.options, level)
  })
</script>

{#if children}{@render children()}{:else}{text}{/if}
