import { createSignal } from 'solid-js'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-solid/image-cropper'
import { Slider } from '@hamur/ui-solid/slider'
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
  const actionsRef: { current: ImageCropperRootActions | null } = { current: null }
  const [zoom, setZoom] = createSignal(1)
  const [rotation, setRotation] = createSignal(0)
  const [flip, setFlip] = createSignal<ImageCropperFlip>('none')
  const [result, setResult] = createSignal<string | null>(null)

  const turn = (by: number) => setRotation(180 - ((((180 - rotation() - by) % 360) + 360) % 360))
  const flipAlong = (axis: 'horizontal' | 'vertical') => {
    const next = getImageCropperScreenFlip({ rotation: rotation(), flip: flip() }, axis)
    setRotation(next.rotation)
    setFlip(next.flip)
  }
  const crop = async () => {
    const blob = await actionsRef.current!.toBlob()
    const previous = result()
    if (previous) URL.revokeObjectURL(previous)
    setResult(URL.createObjectURL(blob))
  }

  return (
    <div class="stack">
      <ImageCropper.Root
        class="image-cropper"
        zoom={zoom()}
        rotation={rotation()}
        flip={flip()}
        actionsRef={actionsRef}
        {...play('Root', {
          onZoomChange: (next: number) => setZoom(next),
          onRotationChange: (next: number) => setRotation(next),
          onFlipChange: (next: ImageCropperFlip) => setFlip(next),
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
            {HANDLES.map((position) => (
              <ImageCropper.Handle
                class="image-cropper-handle"
                position={position}
                {...play('Handle')}
              />
            ))}
          </ImageCropper.Area>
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
      <div class="row image-cropper-toolbar">
        <button class="button" type="button" onClick={() => turn(-90)}>
          Rotate left
        </button>
        <button class="button" type="button" onClick={() => turn(90)}>
          Rotate right
        </button>
        <button class="button" type="button" onClick={() => flipAlong('horizontal')}>
          Flip horizontal
        </button>
        <button class="button" type="button" onClick={() => flipAlong('vertical')}>
          Flip vertical
        </button>
        <button class="button" type="button" onClick={crop}>
          Crop
        </button>
      </div>
      <p class="muted">
        Rotation: {rotation()}°. Flip: {flip()}.
      </p>
      {result() ? (
        <img class="image-cropper-result" src={result()!} alt="The cropped image" />
      ) : null}
    </div>
  )
}
