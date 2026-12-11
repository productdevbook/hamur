import { createSignal } from 'solid-js'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { Button } from '@hamur/ui/solid/button'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '@hamur/ui/solid/image-cropper'
import { Slider } from '@hamur/ui/solid/slider'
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

export default function ImageCropperDemo() {
  const [zoom, setZoom] = createSignal(1)
  const [rotation, setRotation] = createSignal(0)
  const [flip, setFlip] = createSignal<ImageCropperFlip>('none')
  const turn = (by: number) => setRotation(180 - ((((180 - rotation() - by) % 360) + 360) % 360))
  const flipAlong = (axis: 'horizontal' | 'vertical') => {
    const next = getImageCropperScreenFlip({ rotation: rotation(), flip: flip() }, axis)
    setRotation(next.rotation)
    setFlip(next.flip)
  }
  return (
    <div class="grid w-full max-w-md gap-4">
      <ImageCropper
        zoom={zoom()}
        onZoomChange={(next) => setZoom(next)}
        rotation={rotation()}
        onRotationChange={(next) => setRotation(next)}
        flip={flip()}
        onFlipChange={(next) => setFlip(next)}
      >
        <ImageCropperViewport class="h-72">
          <ImageCropperImage src={photo} alt="A lake at sunset below purple mountains" />
          <ImageCropperArea>
            <ImageCropperGrid />
            {HANDLES.map((position) => (
              <ImageCropperHandle position={position} />
            ))}
          </ImageCropperArea>
        </ImageCropperViewport>
        <ImageCropperStatus />
      </ImageCropper>
      <Slider
        value={[zoom()]}
        onValueChange={(value) => setZoom((value as number[])[0])}
        min={1}
        max={5}
        step={0.1}
        aria-label="Zoom"
      />
      <Slider
        value={[rotation()]}
        onValueChange={(value) => setRotation((value as number[])[0])}
        min={-180}
        max={180}
        step={1}
        aria-label="Rotation"
      />
      <div class="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => turn(-90)}>
          Rotate left
        </Button>
        <Button variant="outline" size="sm" onClick={() => turn(90)}>
          Rotate right
        </Button>
        <Button variant="outline" size="sm" onClick={() => flipAlong('horizontal')}>
          Flip horizontal
        </Button>
        <Button variant="outline" size="sm" onClick={() => flipAlong('vertical')}>
          Flip vertical
        </Button>
      </div>
    </div>
  )
}
