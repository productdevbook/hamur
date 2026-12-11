import * as React from 'react'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-react/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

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

export default function ImageCropperControlledExample() {
  const actionsRef = React.useRef<ImageCropper.Root.Actions | null>(null)
  const [value, setValue] = React.useState<ImageCropperCrop | null>(null)
  const [reason, setReason] = React.useState('none yet')
  const [ratio, setRatio] = React.useState('free')
  return (
    <div className="stack">
      <label className="field">
        Aspect ratio
        <select className="input" value={ratio} onChange={(event) => setRatio(event.target.value)}>
          {Object.keys(RATIOS).map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
      <ImageCropper.Root
        className="image-cropper"
        value={value}
        aspectRatio={RATIOS[ratio]}
        actionsRef={actionsRef}
        {...play('Root', {
          onValueChange: (
            next: ImageCropperCrop | null,
            details: ImageCropper.Root.ChangeEventDetails,
          ) => {
            setValue(next)
            setReason(details.reason)
          },
        })}
      >
        <ImageCropper.Viewport className="image-cropper-viewport" {...play('Viewport')}>
          <ImageCropper.Image
            src={photo}
            alt="A lake at sunset below purple mountains"
            {...play('Image')}
          />
          <ImageCropper.Area className="image-cropper-area" {...play('Area')}>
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
      </ImageCropper.Root>
      <p className="muted">
        {value
          ? `x ${value.x}, y ${value.y}, width ${value.width}, height ${value.height}`
          : 'No crop yet'}
      </p>
      <p className="muted">Reason: {reason}</p>
      <div className="row">
        <button className="button" type="button" onClick={() => actionsRef.current?.reset()}>
          Reset
        </button>
      </div>
    </div>
  )
}
