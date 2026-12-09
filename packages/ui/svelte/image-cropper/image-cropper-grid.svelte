<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperGridProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperGridClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperGridProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Grid
  bind:ref
  data-slot="image-cropper-grid"
  class={cn(imageCropperGridClassName, className)}
  {...restProps}
/>
