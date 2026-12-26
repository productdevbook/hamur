<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureVideoProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureVideoClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CameraCaptureVideoProps & {
    ref?: HTMLElementTagNameMap['video'] | null
    class?: ClassValue
  } = $props()
</script>

<CameraCapturePrimitive.Video
  bind:ref
  data-slot="camera-capture-video"
  class={cn(cameraCaptureVideoClassName, className)}
  {...restProps}
/>
