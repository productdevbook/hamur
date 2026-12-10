<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useScrollArrowDirection } from './selectParts.svelte'

  // A scroll arrow's children, else its triangle.
  let { children }: { children?: Snippet | undefined } = $props()
  const direction = useScrollArrowDirection()
</script>

{#if children}{@render children()}{:else}{direction === 'up' ? '▲' : '▼'}{/if}
