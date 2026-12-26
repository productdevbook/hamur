<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    VoiceRecorder as VoiceRecorderPrimitive,
    type VoiceRecorderCancelProps,
  } from '@hamur/ui-svelte/voice-recorder'
  import { voiceRecorderCancelClassName } from '../../styles/voice-recorder.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps,
  }: VoiceRecorderCancelProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<VoiceRecorderPrimitive.Cancel
  bind:ref
  data-slot="voice-recorder-cancel"
  class={cn(buttonVariants({ variant, size }), voiceRecorderCancelClassName, className)}
  {...restProps}
/>
