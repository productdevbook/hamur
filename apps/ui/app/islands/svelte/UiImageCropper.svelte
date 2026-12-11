<script lang="ts">
  import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    ImageCropper,
    ImageCropperArea,
    ImageCropperGrid,
    ImageCropperHandle,
    ImageCropperImage,
    ImageCropperStatus,
    ImageCropperViewport,
  } from '@hamur/ui/svelte/image-cropper/index.js'
  import { Slider } from '@hamur/ui/svelte/slider/index.js'
  import photo from '../../../../ui-examples/app/assets/image-cropper-photo.jpg'

  const HANDLES = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ] as const

  let zoom = $state(1)
  let rotation = $state(0)
  let flip = $state<ImageCropperFlip>('none')
  function turn(by: number) {
    rotation = 180 - ((((180 - rotation - by) % 360) + 360) % 360)
  }
  function flipAlong(axis: 'horizontal' | 'vertical') {
    const next = getImageCropperScreenFlip({ rotation, flip }, axis)
    rotation = next.rotation
    flip = next.flip
  }
</script>

<div class="grid w-full max-w-md gap-4">
  <ImageCropper
    {zoom}
    onZoomChange={(next: number) => (zoom = next)}
    {rotation}
    onRotationChange={(next: number) => (rotation = next)}
    {flip}
    onFlipChange={(next: ImageCropperFlip) => (flip = next)}
  >
    <ImageCropperViewport class="h-72">
      <ImageCropperImage src={photo} alt="A lake at sunset below purple mountains" />
      <ImageCropperArea>
        <ImageCropperGrid />
        {#each HANDLES as position (position)}
          <ImageCropperHandle {position} />
        {/each}
      </ImageCropperArea>
    </ImageCropperViewport>
    <ImageCropperStatus />
  </ImageCropper>
  <Slider
    value={[zoom]}
    onValueChange={(value) => {
      zoom = typeof value === 'number' ? value : value[0]
    }}
    min={1}
    max={5}
    step={0.1}
    aria-label="Zoom"
  />
  <Slider
    value={[rotation]}
    onValueChange={(value) => {
      rotation = typeof value === 'number' ? value : value[0]
    }}
    min={-180}
    max={180}
    step={1}
    aria-label="Rotation"
  />
  <div class="flex flex-wrap gap-2">
    <Button variant="outline" size="sm" onclick={() => turn(-90)}>Rotate left</Button>
    <Button variant="outline" size="sm" onclick={() => turn(90)}>Rotate right</Button>
    <Button variant="outline" size="sm" onclick={() => flipAlong('horizontal')}>
      Flip horizontal
    </Button>
    <Button variant="outline" size="sm" onclick={() => flipAlong('vertical')}>Flip vertical</Button>
  </div>
</div>
