<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tourText } from '@hamur/ui-dom/tour-primitive'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('tour')!, (state, options) =>
    tourText('previous', state, options),
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
