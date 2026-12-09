<script lang="ts">
  import type { Snippet } from 'svelte'
  import { TREE_SELECT_ICON } from '@hamur/ui-dom/tree-select'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}{TREE_SELECT_ICON}{/if}
