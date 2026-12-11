<script lang="ts">
  import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
  import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-svelte/image-cropper'
  import { Slider } from '@hamur/ui-svelte/slider'
  import photo from '../../assets/image-cropper-photo.jpg'
  import { play } from './_play'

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

  const actionsRef: { current: ImageCropperRootActions | null } = { current: null }
  let zoom = $state(1)
  let rotation = $state(0)
  let flip = $state<ImageCropperFlip>('none')
  let result = $state<string | null>(null)

  function turn(by: number) {
    rotation = 180 - ((((180 - rotation - by) % 360) + 360) % 360)
  }
  function flipAlong(axis: 'horizontal' | 'vertical') {
    const next = getImageCropperScreenFlip({ rotation, flip }, axis)
    rotation = next.rotation
    flip = next.flip
  }
  async function crop() {
    const blob = await actionsRef.current!.toBlob()
    if (result) URL.revokeObjectURL(result)
    result = URL.createObjectURL(blob)
  }
</script>

<div class="stack">
  <ImageCropper.Root
    class="image-cropper"
    {zoom}
    {rotation}
    {flip}
    {actionsRef}
    {...play('Root', {
      onZoomChange: (next: number) => (zoom = next),
      onRotationChange: (next: number) => (rotation = next),
      onFlipChange: (next: ImageCropperFlip) => (flip = next),
    })}
  >
    <ImageCropper.Viewport class="image-cropper-viewport" {...play('Viewport')}>
      <ImageCropper.Image
        src={photo}
        alt="A lake at sunset below purple mountains"
        {...play('Image')}
      />
      <ImageCropper.Area class="image-cropper-area" {...play('Area')}>
        <ImageCropper.Grid class="image-cropper-grid" {...play('Grid')} />
        {#each HANDLES as position (position)}
          <ImageCropper.Handle class="image-cropper-handle" {position} {...play('Handle')} />
        {/each}
      </ImageCropper.Area>
    </ImageCropper.Viewport>
    <ImageCropper.Status {...play('Status')} />
  </ImageCropper.Root>
  <Slider.Root
    class="slider"
    min={1}
    max={5}
    step={0.1}
    value={zoom}
    onValueChange={(next: number) => (zoom = next)}
  >
    <div class="slider-head">
      <Slider.Label>Zoom</Slider.Label>
      <span class="muted">{Math.round(zoom * 100)}%</span>
    </div>
    <Slider.Control class="slider-control">
      <Slider.Track class="slider-track">
        <Slider.Indicator class="slider-indicator" />
        <Slider.Thumb class="slider-thumb" aria-label="Zoom" />
      </Slider.Track>
    </Slider.Control>
  </Slider.Root>
  <div class="row image-cropper-toolbar">
    <button class="button" type="button" onclick={() => turn(-90)}>Rotate left</button>
    <button class="button" type="button" onclick={() => turn(90)}>Rotate right</button>
    <button class="button" type="button" onclick={() => flipAlong('horizontal')}>
      Flip horizontal
    </button>
    <button class="button" type="button" onclick={() => flipAlong('vertical')}>
      Flip vertical
    </button>
    <button class="button" type="button" onclick={crop}>Crop</button>
  </div>
  <p class="muted">Rotation: {rotation}°. Flip: {flip}.</p>
  {#if result}
    <img class="image-cropper-result" src={result} alt="The cropped image" />
  {/if}
</div>
