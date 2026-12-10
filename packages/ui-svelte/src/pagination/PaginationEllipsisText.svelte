<script lang="ts">
  import type { Snippet } from 'svelte'
  import { PAGINATION_ELLIPSIS_TEXT } from '@hamur/ui-dom/pagination'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}{PAGINATION_ELLIPSIS_TEXT}{/if}
