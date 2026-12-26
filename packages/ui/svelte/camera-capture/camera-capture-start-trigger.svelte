<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureStartTriggerProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureStartTriggerClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: CameraCaptureStartTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CameraCapturePrimitive.StartTrigger
  bind:ref
  data-slot="camera-capture-start-trigger"
  class={cn(buttonVariants({ variant, size }), cameraCaptureStartTriggerClassName, className)}
  {...restProps}
/>
