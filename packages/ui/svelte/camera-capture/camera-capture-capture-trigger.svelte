<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureCaptureTriggerProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureCaptureTriggerClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: CameraCaptureCaptureTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CameraCapturePrimitive.CaptureTrigger
  bind:ref
  data-slot="camera-capture-capture-trigger"
  class={cn(buttonVariants({ variant, size }), cameraCaptureCaptureTriggerClassName, className)}
  {...restProps}
/>
