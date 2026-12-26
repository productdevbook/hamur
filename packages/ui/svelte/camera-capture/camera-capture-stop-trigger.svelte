<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureStopTriggerProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureStopTriggerClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: CameraCaptureStopTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CameraCapturePrimitive.StopTrigger
  bind:ref
  data-slot="camera-capture-stop-trigger"
  class={cn(buttonVariants({ variant, size }), cameraCaptureStopTriggerClassName, className)}
  {...restProps}
/>
