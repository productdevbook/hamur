<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderErrorProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderErrorClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderErrorProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Error
  bind:ref
  data-slot="voice-recorder-error"
  class={cn(voiceRecorderErrorClassName, className)}
  {...restProps}
/>
