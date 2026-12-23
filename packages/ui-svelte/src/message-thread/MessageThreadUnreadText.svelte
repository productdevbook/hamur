<script lang="ts">
  import type { Snippet } from 'svelte'
  import { messageThreadUnreadLabel } from '@hamur/ui-dom/message-thread'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const label = useSelect(useInstance('message-thread')!, messageThreadUnreadLabel)
</script>

{#if children}{@render children()}{:else}{label.value}{/if}
