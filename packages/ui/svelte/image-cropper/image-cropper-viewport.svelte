<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperViewportProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperViewportClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperViewportProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Viewport
  bind:ref
  data-slot="image-cropper-viewport"
  class={cn(imageCropperViewportClassName, className)}
  {...restProps}
/>
