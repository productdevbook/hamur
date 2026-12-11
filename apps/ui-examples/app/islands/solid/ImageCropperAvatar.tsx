import { createSignal } from 'solid-js'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-solid/image-cropper'
import { Slider } from '@hamur/ui-solid/slider'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

export default function ImageCropperAvatarExample() {
  const [zoom, setZoom] = createSignal(1)
  const [value, setValue] = createSignal<ImageCropperCrop | null>(null)
  return (
    <div class="stack">
      <ImageCropper.Root
        class="image-cropper"
        fixedArea
        shape="circle"
        aspectRatio={1}
        zoom={zoom()}
        labels={{ root: 'Profile photo', area: 'Profile photo crop' }}
        {...play('Root', {
          onZoomChange: (next: number) => setZoom(next),
          onValueChange: (next: ImageCropperCrop | null) => setValue(next),
        })}
      >
        <ImageCropper.Viewport class="image-cropper-viewport" {...play('Viewport')}>
          <ImageCropper.Image
            src={photo}
            alt="A lake at sunset below purple mountains"
            {...play('Image')}
          />
          <ImageCropper.Area class="image-cropper-area" {...play('Area')} />
        </ImageCropper.Viewport>
        <ImageCropper.Status {...play('Status')} />
      </ImageCropper.Root>
      <Slider.Root
        class="slider"
        min={1}
        max={5}
        step={0.1}
        value={zoom()}
        onValueChange={(next) => setZoom(next as number)}
      >
        <div class="slider-head">
          <Slider.Label>Zoom</Slider.Label>
          <span class="muted">{Math.round(zoom() * 100)}%</span>
        </div>
        <Slider.Control class="slider-control">
          <Slider.Track class="slider-track">
            <Slider.Indicator class="slider-indicator" />
            <Slider.Thumb class="slider-thumb" aria-label="Zoom" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <p class="muted">
        {value()
          ? `Square of ${value()!.width} px at ${value()!.x}, ${value()!.y}`
          : 'Loading the photo'}
      </p>
    </div>
  )
}
