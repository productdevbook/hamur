<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getTruncatedTextPopupText } from '@hamur/ui-dom/truncated-text'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('truncated-text')!, getTruncatedTextPopupText)
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
