import { createSignal } from 'solid-js'
import type { ImageCropperCrop } from '@hamur/ui-core'
import {
  ImageCropper,
  type ImageCropperRootActions,
  type ImageCropperRootChangeEventDetails,
} from '@hamur/ui-solid/image-cropper'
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

export default function ImageCropperControlledExample() {
  const actionsRef: { current: ImageCropperRootActions | null } = { current: null }
  const [value, setValue] = createSignal<ImageCropperCrop | null>(null)
  const [reason, setReason] = createSignal('none yet')
  const [ratio, setRatio] = createSignal('free')
  return (
    <div class="stack">
      <label class="field">
        Aspect ratio
        <select
          class="input"
          value={ratio()}
          onChange={(event) => setRatio(event.currentTarget.value)}
        >
          {Object.keys(RATIOS).map((key) => (
            <option value={key}>{key}</option>
          ))}
        </select>
      </label>
      <ImageCropper.Root
        class="image-cropper"
        value={value()}
        aspectRatio={RATIOS[ratio()]}
        actionsRef={actionsRef}
        {...play('Root', {
          onValueChange: (
            next: ImageCropperCrop | null,
            details: ImageCropperRootChangeEventDetails,
          ) => {
            setValue(next)
            setReason(details.reason)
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
            {HANDLES.map((position) => (
              <ImageCropper.Handle
                class="image-cropper-handle"
                position={position}
                {...play('Handle')}
              />
            ))}
          </ImageCropper.Area>
        </ImageCropper.Viewport>
      </ImageCropper.Root>
      <p class="muted">
        {value()
          ? `x ${value()!.x}, y ${value()!.y}, width ${value()!.width}, height ${value()!.height}`
          : 'No crop yet'}
      </p>
      <p class="muted">Reason: {reason()}</p>
      <div class="row">
        <button class="button" type="button" onClick={() => actionsRef.current?.reset()}>
          Reset
        </button>
      </div>
    </div>
  )
}
