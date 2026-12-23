<script lang="ts">
  import type { VoiceRecorderTimeType } from '@hamur/ui-core'
  import { getVoiceRecorderPartTime } from '@hamur/ui-dom/voice-recorder'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import VoiceRecorderTimeDrawn from './parts/VoiceRecorderTimeDrawn.svelte'
  import VoiceRecorderTimeSpoken from './parts/VoiceRecorderTimeSpoken.svelte'

  let { type }: { children?: unknown; type?: VoiceRecorderTimeType | undefined } = $props()
  const instance = useInstance('voice-recorder')!
  const spoken = useSelect(instance, (state, options) => getVoiceRecorderPartTime(state, options, type).spoken)
  const drawn = useSelect(instance, (state, options) => getVoiceRecorderPartTime(state, options, type).drawn)
</script>

<VoiceRecorderTimeSpoken>{spoken.value}</VoiceRecorderTimeSpoken><VoiceRecorderTimeDrawn
  >{drawn.value}</VoiceRecorderTimeDrawn
>
