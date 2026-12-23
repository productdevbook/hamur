<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    getVoiceRecorderViewStatus,
    getVoiceRecorderWaveform,
  } from '@hamur/ui-dom/voice-recorder'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const instance = useInstance('voice-recorder')!
  const levels = useSelect(instance, (state) => state.levels)
  const value = useSelect(instance, (state) => state.value)
  const count = useSelect(instance, (_, options) => options.bars)
  const status = useSelect(instance, (state) => getVoiceRecorderViewStatus(state))
  const bars = $derived.by(() => {
    void [levels.value, value.value, count.value, status.value]
    return getVoiceRecorderWaveform(instance.state as never, instance.options as never)
  })
</script>

{#each bars as bar, index (index)}<rect {...bar} />{/each}{@render children?.()}
