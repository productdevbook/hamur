<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getVoiceRecorderErrorText } from '@hamur/ui-dom/voice-recorder'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('voice-recorder')!, (state, options) =>
    getVoiceRecorderErrorText(state, options),
  )
</script>

{#if children}{@render children()}{:else}{text.value ?? ''}{/if}
