<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderStatusProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderStatusClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderStatusProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Status
  bind:ref
  data-slot="voice-recorder-status"
  class={cn(voiceRecorderStatusClassName, className)}
  {...restProps}
/>
