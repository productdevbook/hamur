<script lang="ts">
  import type { Snippet } from 'svelte'

  // An item indicator's children, else the check mark.
  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}✔️{/if}
