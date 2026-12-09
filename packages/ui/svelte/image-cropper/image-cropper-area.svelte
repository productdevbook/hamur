<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperAreaProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperAreaClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperAreaProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Area
  bind:ref
  data-slot="image-cropper-area"
  class={cn(imageCropperAreaClassName, className)}
  {...restProps}
/>
