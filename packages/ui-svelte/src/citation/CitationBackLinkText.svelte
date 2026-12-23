<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCitationText } from '@hamur/ui-dom/citation'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireInstance } from '../internals/primitive-popup.svelte'
  import { useCitationSource } from './citationParts.svelte'

  let { reference, children }: { reference?: number | undefined; children?: Snippet | undefined } = $props()
  const instance = requireInstance('citation')
  const source = useCitationSource()
  const text = useSelect(instance, (state, options) => getCitationText('backLink', state, options, { source: source(), reference }))
</script>

{#if children}{@render children()}{:else}{text.value}{/if}
