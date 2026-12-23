<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCitationText } from '@hamur/ui-dom/citation'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireInstance } from '../internals/primitive-popup.svelte'

  let { source, children }: { source: string; children?: Snippet | undefined } = $props()
  const instance = requireInstance('citation')
  const text = useSelect(instance, (state, options) => getCitationText('noteRef', state, options, { source }))
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
