<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderTriggerProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderTriggerClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'icon-sm',
    ...restProps,
  }: VoiceRecorderTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<VoiceRecorderPrimitive.Trigger
  bind:ref
  data-slot="voice-recorder-trigger"
  class={cn(buttonVariants({ variant, size }), voiceRecorderTriggerClassName, className)}
  {...restProps}
/>
