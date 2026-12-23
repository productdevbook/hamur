<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCitationText } from '@hamur/ui-dom/citation'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireInstance } from '../internals/primitive-popup.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = requireInstance('citation')
  const text = useSelect(instance, (state, options) => getCitationText('listLink', state, options))
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
