<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderPauseProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderPauseClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'icon-sm',
    ...restProps,
  }: VoiceRecorderPauseProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<VoiceRecorderPrimitive.Pause
  bind:ref
  data-slot="voice-recorder-pause"
  class={cn(buttonVariants({ variant, size }), voiceRecorderPauseClassName, className)}
  {...restProps}
/>
