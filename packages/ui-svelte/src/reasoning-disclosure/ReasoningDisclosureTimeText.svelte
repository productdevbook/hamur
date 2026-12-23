<script lang="ts">
  import type { Snippet } from 'svelte'
  import { reasoningDisclosureTimeText } from '@hamur/ui-dom/reasoning-disclosure'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('reasoning-disclosure')!, reasoningDisclosureTimeText)
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
