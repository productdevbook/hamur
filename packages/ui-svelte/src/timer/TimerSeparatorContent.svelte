<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getTimerSeparatorText } from '@hamur/ui-dom/timer'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('timer')!, (state, options) =>
    getTimerSeparatorText(state, options),
  )
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
