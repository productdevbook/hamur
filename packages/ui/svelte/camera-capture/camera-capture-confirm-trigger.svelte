<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureConfirmTriggerProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureConfirmTriggerClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'sm',
    ...restProps,
  }: CameraCaptureConfirmTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CameraCapturePrimitive.ConfirmTrigger
  bind:ref
  data-slot="camera-capture-confirm-trigger"
  class={cn(buttonVariants({ variant, size }), cameraCaptureConfirmTriggerClassName, className)}
  {...restProps}
/>
