import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { FileUpload } from '@hamur/ui-react/file-upload'
import { Form } from '@hamur/ui-react/form'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function FileUploadFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted(
          [...new FormData(form)]
            .map(([key, value]) => `${key}=${value instanceof File ? value.name : value}`)
            .join('&'),
        )
      }}
    >
      <Field.Root name="resume" className="field">
        <Field.Label className="file-upload-label">Résumé</Field.Label>
        <FileUpload.Root className="file-upload" accept=".pdf,application/pdf" required>
          <FileUpload.Dropzone className="file-upload-dropzone">
            Drop your résumé here or click to choose it
          </FileUpload.Dropzone>
          <FileUpload.List className="file-upload-list">
            {(file: File) => (
              <FileUpload.Item file={file} className="file-upload-item">
                <FileUpload.ItemName className="file-upload-name" />
                <FileUpload.ItemSize className="file-upload-size" />
                <FileUpload.ItemRemove className="file-upload-remove">
                  <RemoveIcon />
                </FileUpload.ItemRemove>
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.List rejected className="file-upload-list">
            {(file: File) => (
              <FileUpload.Item file={file} className="file-upload-item">
                <FileUpload.ItemName className="file-upload-name" />
                <FileUpload.ItemError className="file-upload-error" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </FileUpload.Root>
        <Field.Description className="muted">One PDF.</Field.Description>
        <Field.Error className="error" match="valueMissing">
          Attach your résumé before you send.
        </Field.Error>
      </Field.Root>
      <button className="button" type="submit">
        Send
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
