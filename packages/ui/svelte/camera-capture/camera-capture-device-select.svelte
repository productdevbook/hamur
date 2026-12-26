<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CameraCapture as CameraCapturePrimitive,
    type CameraCaptureDeviceSelectProps,
  } from '@hamur/ui-svelte/camera-capture'
  import { cameraCaptureDeviceSelectClassName } from '../../styles/camera-capture.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CameraCaptureDeviceSelectProps & {
    ref?: HTMLElementTagNameMap['select'] | null
    class?: ClassValue
  } = $props()
</script>

<CameraCapturePrimitive.DeviceSelect
  bind:ref
  data-slot="camera-capture-device-select"
  class={cn(cameraCaptureDeviceSelectClassName, className)}
  {...restProps}
/>
