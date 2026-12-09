import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { ImageCropper } from '@hamur/ui-react/image-cropper'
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
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="cover" className="field">
        <Field.Label>Cover photo</Field.Label>
        <ImageCropper.Root className="image-cropper" aspectRatio={16 / 9} {...play('Root')}>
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
        </ImageCropper.Root>
        <Field.Description className="muted">
          The crop is sent as JSON in a hidden input.
        </Field.Description>
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Save
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
