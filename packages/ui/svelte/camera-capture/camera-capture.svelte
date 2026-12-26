<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureRootProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CameraCaptureRootProps & {
    class?: ClassValue
  } = $props()
</script>

<CameraCapturePrimitive.Root
  bind:ref
  data-slot="camera-capture"
  class={cn(cameraCaptureClassName, className)}
  {...restProps}
/>
