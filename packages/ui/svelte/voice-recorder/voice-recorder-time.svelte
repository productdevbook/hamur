<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderTimeProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderTimeClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderTimeProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Time
  bind:ref
  data-slot="voice-recorder-time"
  class={cn(voiceRecorderTimeClassName, className)}
  {...restProps}
/>
