import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { ImageCropper } from '@hamur/ui-solid/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from '../play'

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

export default function ImageCropperFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="cover" class="field">
        <Field.Label>Cover photo</Field.Label>
        <ImageCropper.Root class="image-cropper" aspectRatio={16 / 9} {...play('Root')}>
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
        </ImageCropper.Root>
        <Field.Description class="muted">
          The crop is sent as JSON in a hidden input.
        </Field.Description>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Save
        </button>
      </div>
      {submitted() ? <pre class="output">{submitted()}</pre> : null}
    </Form>
  )
}
