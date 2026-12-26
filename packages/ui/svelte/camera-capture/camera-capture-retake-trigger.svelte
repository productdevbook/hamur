<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureRetakeTriggerProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureRetakeTriggerClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps,
  }: CameraCaptureRetakeTriggerProps & {
    ref?: HTMLElementTagNameMap['button'] | null
    class?: ClassValue
  } & ButtonVariants = $props()
</script>

<CameraCapturePrimitive.RetakeTrigger
  bind:ref
  data-slot="camera-capture-retake-trigger"
  class={cn(buttonVariants({ variant, size }), cameraCaptureRetakeTriggerClassName, className)}
  {...restProps}
/>
