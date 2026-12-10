import * as React from 'react'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { Button } from '@/components/ui/button'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '@/components/ui/image-cropper'
import { Slider } from '@/components/ui/slider'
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
  const [zoom, setZoom] = React.useState(1)
  const [rotation, setRotation] = React.useState(0)
  const [flip, setFlip] = React.useState<ImageCropperFlip>('none')
  const turn = (by: number) => setRotation(180 - ((((180 - rotation - by) % 360) + 360) % 360))
  const flipAlong = (axis: 'horizontal' | 'vertical') => {
    const next = getImageCropperScreenFlip({ rotation, flip }, axis)
    setRotation(next.rotation)
    setFlip(next.flip)
  }
  return (
    <div className="grid w-full max-w-md gap-4">
      <ImageCropper
        zoom={zoom}
        onZoomChange={setZoom}
        rotation={rotation}
        onRotationChange={setRotation}
        flip={flip}
        onFlipChange={setFlip}
      >
        <ImageCropperViewport className="h-72">
          <ImageCropperImage src={photo} alt="A lake at sunset below purple mountains" />
          <ImageCropperArea>
            <ImageCropperGrid />
            {HANDLES.map((position) => (
              <ImageCropperHandle key={position} position={position} />
            ))}
          </ImageCropperArea>
        </ImageCropperViewport>
        <ImageCropperStatus />
      </ImageCropper>
      <Slider
        value={[zoom]}
        onValueChange={(value) => setZoom((value as number[])[0])}
        min={1}
        max={5}
        step={0.1}
        aria-label="Zoom"
      />
      <Slider
        value={[rotation]}
        onValueChange={(value) => setRotation((value as number[])[0])}
        min={-180}
        max={180}
        step={1}
        aria-label="Rotation"
      />
      <div className="flex flex-wrap gap-2">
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
