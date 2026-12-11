import * as React from 'react'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-react/image-cropper'
import { Slider } from '@hamur/ui-react/slider'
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

export default function ImageCropperExample() {
  const actionsRef = React.useRef<ImageCropper.Root.Actions | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const [rotation, setRotation] = React.useState(0)
  const [flip, setFlip] = React.useState<ImageCropperFlip>('none')
  const [result, setResult] = React.useState<string | null>(null)

  const turn = (by: number) => setRotation(180 - ((((180 - rotation - by) % 360) + 360) % 360))
  const flipAlong = (axis: 'horizontal' | 'vertical') => {
    const next = getImageCropperScreenFlip({ rotation, flip }, axis)
    setRotation(next.rotation)
    setFlip(next.flip)
  }
  const crop = async () => {
    const blob = await actionsRef.current!.toBlob()
    if (result) URL.revokeObjectURL(result)
    setResult(URL.createObjectURL(blob))
  }

  return (
    <div className="stack">
      <ImageCropper.Root
        className="image-cropper"
        zoom={zoom}
        rotation={rotation}
        flip={flip}
        actionsRef={actionsRef}
        {...play('Root', {
          onZoomChange: (next: number) => setZoom(next),
          onRotationChange: (next: number) => setRotation(next),
          onFlipChange: (next: ImageCropperFlip) => setFlip(next),
        })}
      >
        <ImageCropper.Viewport className="image-cropper-viewport" {...play('Viewport')}>
          <ImageCropper.Image
            src={photo}
            alt="A lake at sunset below purple mountains"
            {...play('Image')}
          />
          <ImageCropper.Area className="image-cropper-area" {...play('Area')}>
            <ImageCropper.Grid className="image-cropper-grid" {...play('Grid')} />
            {HANDLES.map((position) => (
              <ImageCropper.Handle
                key={position}
                className="image-cropper-handle"
                position={position}
                {...play('Handle')}
              />
            ))}
          </ImageCropper.Area>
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
      <div className="row image-cropper-toolbar">
        <button className="button" type="button" onClick={() => turn(-90)}>
          Rotate left
        </button>
        <button className="button" type="button" onClick={() => turn(90)}>
          Rotate right
        </button>
        <button className="button" type="button" onClick={() => flipAlong('horizontal')}>
          Flip horizontal
        </button>
        <button className="button" type="button" onClick={() => flipAlong('vertical')}>
          Flip vertical
        </button>
        <button className="button" type="button" onClick={crop}>
          Crop
        </button>
      </div>
      <p className="muted">
        Rotation: {rotation}°. Flip: {flip}.
      </p>
      {result ? (
        <img className="image-cropper-result" src={result} alt="The cropped image" />
      ) : null}
    </div>
  )
}
