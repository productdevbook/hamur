<script lang="ts">
  import {
    ImageCropper as ImageCropperPrimitive,
    type ImageCropperStatusProps,
  } from '@hamur/ui-svelte/image-cropper'

  let { ref = $bindable(null), ...restProps }: ImageCropperStatusProps & { ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ImageCropperPrimitive.Status bind:ref data-slot="image-cropper-status" {...restProps} />
