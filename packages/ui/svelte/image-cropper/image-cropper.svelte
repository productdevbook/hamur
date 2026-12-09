<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperRootProps,
  } from '@hamur/ui-svelte/image-cropper'
  import { imageCropperClassName } from '../../styles/image-cropper.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ImageCropperRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<ImageCropperPrimitive.Root
  bind:ref
  data-slot="image-cropper"
  class={cn(imageCropperClassName, className)}
  {...restProps}
/>
