<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useTagContext } from './tagParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const context = useTagContext()
</script>

{#if children}{@render children()}{:else if context}{String(context.tag.value)}{/if}
