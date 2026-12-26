<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderRootProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: VoiceRecorderRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<VoiceRecorderPrimitive.Root
  bind:ref
  data-slot="voice-recorder"
  class={cn(voiceRecorderClassName, className)}
  {...restProps}
/>
