<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperImageProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperImageClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperImageProps & {
    ref?: HTMLElementTagNameMap['img'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Image
  bind:ref
  data-slot="image-cropper-image"
  class={cn(imageCropperImageClassName, className)}
  {...restProps}
/>
