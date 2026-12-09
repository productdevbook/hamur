<script lang="ts">
  import type { Snippet } from 'svelte'
  import { BREADCRUMB_ELLIPSIS_TEXT } from '@hamur/ui-dom/breadcrumb'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}{BREADCRUMB_ELLIPSIS_TEXT}{/if}
