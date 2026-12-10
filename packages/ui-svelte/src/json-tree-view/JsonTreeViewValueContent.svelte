<script lang="ts">
  import type { Snippet } from 'svelte'
  import Pieces from './JsonTreeViewPieces.svelte'
  import { useJsonNode } from './jsonTreeViewParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const view = useJsonNode()
  const pieces = $derived(view.node ? view.api.json.getValuePieces(view.node) : [])
</script>

{#if children}{@render children()}{:else}<Pieces {pieces} />{/if}
