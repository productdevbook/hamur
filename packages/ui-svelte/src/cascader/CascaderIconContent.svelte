<script lang="ts">
  import type { Snippet } from 'svelte'
  import { CASCADER_ICON } from '@hamur/ui-dom/cascader'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}{CASCADER_ICON}{/if}
