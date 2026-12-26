<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCapturePreviewProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCapturePreviewClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CameraCapturePreviewProps & {
    ref?: HTMLElementTagNameMap['img'] | null
    class?: ClassValue
  } = $props()
</script>

<CameraCapturePrimitive.Preview
  bind:ref
  data-slot="camera-capture-preview"
  class={cn(cameraCapturePreviewClassName, className)}
  {...restProps}
/>
