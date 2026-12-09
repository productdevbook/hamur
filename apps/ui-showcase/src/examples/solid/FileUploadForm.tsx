import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { FileUpload } from '@hamur/ui-solid/file-upload'
import { Form } from '@hamur/ui-solid/form'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function FileUploadFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted(
          [...new FormData(form)]
            .map(([key, value]) => `${key}=${value instanceof File ? value.name : value}`)
            .join('&'),
        )
      }}
    >
      <Field.Root name="resume" class="field">
        <Field.Label class="file-upload-label">Résumé</Field.Label>
        <FileUpload.Root class="file-upload" accept=".pdf,application/pdf" required>
          <FileUpload.Dropzone class="file-upload-dropzone">
            Drop your résumé here or click to choose it
          </FileUpload.Dropzone>
          <FileUpload.List class="file-upload-list">
            {(file: File) => (
              <FileUpload.Item file={file} class="file-upload-item">
                <FileUpload.ItemName class="file-upload-name" />
                <FileUpload.ItemSize class="file-upload-size" />
                <FileUpload.ItemRemove class="file-upload-remove">
                  <RemoveIcon />
                </FileUpload.ItemRemove>
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.List rejected class="file-upload-list">
            {(file: File) => (
              <FileUpload.Item file={file} class="file-upload-item">
                <FileUpload.ItemName class="file-upload-name" />
                <FileUpload.ItemError class="file-upload-error" />
              </FileUpload.Item>
            )}
          </FileUpload.List>
        </FileUpload.Root>
        <Field.Description class="muted">One PDF.</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Attach your résumé before you send.
        </Field.Error>
      </Field.Root>
      <button class="button" type="submit">
        Send
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
