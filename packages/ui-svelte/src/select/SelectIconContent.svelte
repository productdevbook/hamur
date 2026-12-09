<script lang="ts">
  import type { Snippet } from 'svelte'
  import { selectIconGlyph } from '@hamur/ui-dom/select'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{#if children}{@render children()}{:else}{selectIconGlyph}{/if}
