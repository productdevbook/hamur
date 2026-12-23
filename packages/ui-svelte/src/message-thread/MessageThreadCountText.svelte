<script lang="ts">
  import type { Snippet } from 'svelte'
  import { messageThreadBranchCount } from '@hamur/ui-dom/message-thread'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const label = useSelect(useInstance('message-thread-branches')!, messageThreadBranchCount)
</script>

{#if children}{@render children()}{:else}{label.value}{/if}
