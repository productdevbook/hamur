<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderAudioProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderAudioClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderAudioProps & {
    ref?: HTMLElementTagNameMap['audio'] | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Audio
  bind:ref
  data-slot="voice-recorder-audio"
  class={cn(voiceRecorderAudioClassName, className)}
  {...restProps}
/>
