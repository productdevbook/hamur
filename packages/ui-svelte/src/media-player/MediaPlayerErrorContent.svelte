<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getMediaPlayerErrorText } from '@hamur/ui-dom/media-player-primitive'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('media-player')!, (state, options) =>
    getMediaPlayerErrorText(state, options),
  )
</script>

{#if children}{@render children()}{:else}{text.value ?? ''}{/if}
