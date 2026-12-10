<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useJsonNode } from './jsonTreeViewParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const view = useJsonNode()
  const text = $derived(view.node ? view.api.json.getCountText(view.node) : '')
</script>

{#if children}{@render children()}{:else}{text}{/if}
