import * as React from 'react'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-react/image-cropper'
import { Slider } from '@hamur/ui-react/slider'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

export default function ImageCropperAvatarExample() {
  const [zoom, setZoom] = React.useState(1)
  const [value, setValue] = React.useState<ImageCropperCrop | null>(null)
  return (
    <div className="stack">
      <ImageCropper.Root
        className="image-cropper"
        fixedArea
        shape="circle"
        aspectRatio={1}
        zoom={zoom}
        labels={{ root: 'Profile photo', area: 'Profile photo crop' }}
        {...play('Root', {
          onZoomChange: (next: number) => setZoom(next),
          onValueChange: (next: ImageCropperCrop | null) => setValue(next),
        })}
      >
        <ImageCropper.Viewport className="image-cropper-viewport" {...play('Viewport')}>
          <ImageCropper.Image
            src={photo}
            alt="A lake at sunset below purple mountains"
            {...play('Image')}
          />
          <ImageCropper.Area className="image-cropper-area" {...play('Area')} />
        </ImageCropper.Viewport>
        <ImageCropper.Status {...play('Status')} />
      </ImageCropper.Root>
      <Slider.Root
        className="slider"
        min={1}
        max={5}
        step={0.1}
        value={zoom}
        onValueChange={(next) => setZoom(next)}
      >
        <div className="slider-head">
          <Slider.Label>Zoom</Slider.Label>
          <span className="muted">{Math.round(zoom * 100)}%</span>
        </div>
        <Slider.Control className="slider-control">
          <Slider.Track className="slider-track">
            <Slider.Indicator className="slider-indicator" />
            <Slider.Thumb className="slider-thumb" aria-label="Zoom" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <p className="muted">
        {value ? `Square of ${value.width} px at ${value.x}, ${value.y}` : 'Loading the photo'}
      </p>
    </div>
  )
}
