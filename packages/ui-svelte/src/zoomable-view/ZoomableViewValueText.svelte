<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getZoomableViewValueText } from '@hamur/ui-dom/zoomable-view'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('zoomable-view')!, getZoomableViewValueText)
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
