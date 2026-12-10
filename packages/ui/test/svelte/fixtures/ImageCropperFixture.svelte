<script lang="ts">
  import {
    ImageCropper,
    ImageCropperArea,
    ImageCropperGrid,
    ImageCropperHandle,
    ImageCropperImage,
    ImageCropperStatus,
    ImageCropperViewport,
  } from '../../../svelte/image-cropper'

  const positions = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ] as const

  let {
    class: className,
    src,
    shape,
  }: { class?: string; src: string; shape?: 'rectangle' | 'circle' } = $props()
</script>

<ImageCropper class={className} {shape}>
  <ImageCropperViewport class="h-72">
    <ImageCropperImage {src} alt="Photo" />
    <ImageCropperArea>
      <ImageCropperGrid />
      {#each positions as position (position)}
        <ImageCropperHandle {position} />
      {/each}
    </ImageCropperArea>
  </ImageCropperViewport>
  <ImageCropperStatus />
</ImageCropper>
