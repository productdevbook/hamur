<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderWaveformProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderWaveformClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderWaveformProps & {
    ref?: SVGElement | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Waveform
  bind:ref
  data-slot="voice-recorder-waveform"
  class={cn(voiceRecorderWaveformClassName, className)}
  {...restProps}
/>
