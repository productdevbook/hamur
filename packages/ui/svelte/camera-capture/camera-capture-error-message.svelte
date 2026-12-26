<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureErrorMessageProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureErrorMessageClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CameraCaptureErrorMessageProps & {
    class?: ClassValue
  } = $props()
</script>

<CameraCapturePrimitive.ErrorMessage
  bind:ref
  data-slot="camera-capture-error-message"
  class={cn(cameraCaptureErrorMessageClassName, className)}
  {...restProps}
/>
