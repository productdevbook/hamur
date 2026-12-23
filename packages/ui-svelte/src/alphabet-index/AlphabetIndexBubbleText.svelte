<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { AlphabetIndexView } from '@hamur/ui-dom/alphabet-index'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const letter = useSelect(
    useInstance('alphabet-index')!,
    (state: AlphabetIndexView) => state.bubble?.value,
  )
</script>

{#if children}{@render children()}{:else}{letter.value}{/if}
