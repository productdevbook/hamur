<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useFileUploadItemContext } from './fileUploadParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const context = useFileUploadItemContext()
</script>

{#if children}{@render children()}{:else}{context.item.file.name}{/if}
