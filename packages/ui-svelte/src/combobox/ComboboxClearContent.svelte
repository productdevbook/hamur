<script lang="ts">
  import type { Snippet } from 'svelte'

  // The clear button's children, else its default text.
  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}x{/if}
