<script lang="ts">
  import type { ImageCropperCrop } from '@hamur/ui-core'
  import {
    ImageCropper,
    type ImageCropperRootActions,
    type ImageCropperRootChangeEventDetails,
  } from '@hamur/ui-svelte/image-cropper'
  import photo from '../../assets/image-cropper-photo.jpg'
  import { play } from '../play'

  const RATIOS: Record<string, number | undefined> = {
    free: undefined,
    '1:1': 1,
    '16:9': 16 / 9,
    '4:3': 4 / 3,
  }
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
  let value = $state<ImageCropperCrop | null>(null)
  let reason = $state('none yet')
  let ratio = $state('free')
</script>

<div class="stack">
  <label class="field">
    Aspect ratio
    <select class="input" onchange={(event) => (ratio = event.currentTarget.value)}>
      {#each Object.keys(RATIOS) as key (key)}
        <option value={key} selected={key === ratio}>{key}</option>
      {/each}
    </select>
  </label>
  <ImageCropper.Root
    class="image-cropper"
    {value}
    aspectRatio={RATIOS[ratio]}
    {actionsRef}
    {...play('Root', {
      onValueChange: (
        next: ImageCropperCrop | null,
        details: ImageCropperRootChangeEventDetails,
      ) => {
        value = next
        reason = details.reason
      },
    })}
  >
    <ImageCropper.Viewport class="image-cropper-viewport" {...play('Viewport')}>
      <ImageCropper.Image
        src={photo}
        alt="A lake at sunset below purple mountains"
        {...play('Image')}
      />
      <ImageCropper.Area class="image-cropper-area" {...play('Area')}>
        {#each HANDLES as position (position)}
          <ImageCropper.Handle class="image-cropper-handle" {position} {...play('Handle')} />
        {/each}
      </ImageCropper.Area>
    </ImageCropper.Viewport>
  </ImageCropper.Root>
  <p class="muted">
    {value
      ? `x ${value.x}, y ${value.y}, width ${value.width}, height ${value.height}`
      : 'No crop yet'}
  </p>
  <p class="muted">Reason: {reason}</p>
  <div class="row">
    <button class="button" type="button" onclick={() => actionsRef.current?.reset()}>Reset</button>
  </div>
</div>
