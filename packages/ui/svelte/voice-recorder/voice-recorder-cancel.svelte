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
    children,
    ...restProps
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
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-icon="cancel">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  {/if}
</VoiceRecorderPrimitive.Cancel>
