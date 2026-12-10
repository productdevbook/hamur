<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperHandleProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperHandleClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperHandleProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Handle
  bind:ref
  data-slot="image-cropper-handle"
  class={cn(imageCropperHandleClassName, className)}
  {...restProps}
/>
