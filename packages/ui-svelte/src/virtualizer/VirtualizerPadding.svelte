<script lang="ts">
  import { getVirtualizerPartLayout, getVirtualizerPartView } from '@hamur/ui-dom/virtualizer'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import VirtualizerPart from './VirtualizerPart.svelte'

  let { position }: { position: 'before' | 'after'; [key: string]: unknown } = $props()
  const padded = useSelect(
    useInstance('virtualizer')!,
    (state, options) =>
      getVirtualizerPartLayout(options) === 'table' &&
      getVirtualizerPartView(state, options).snapshot.enabled,
  )
</script>

{#if padded.value}<tbody><VirtualizerPart slot="padding" tag="tr" slotProps={{ key: position }} /></tbody>{/if}
