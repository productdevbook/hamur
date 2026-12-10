<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getClipboardInputValue } from '@hamur/ui-core'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('clipboard')!, (_, options) =>
    getClipboardInputValue(options.value),
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
