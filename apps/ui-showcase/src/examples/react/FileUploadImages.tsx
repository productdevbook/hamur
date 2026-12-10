import { Field } from '@hamur/ui-react/field'
import { FileUpload } from '@hamur/ui-react/file-upload'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function FileUploadImagesExample() {
  return (
    <Field.Root className="field">
      <Field.Label className="file-upload-label">Photos</Field.Label>
      <FileUpload.Root
        className="file-upload"
        multiple
        accept="image/*"
        maxFiles={4}
        maxSize={1_000_000}
      >
        <FileUpload.Dropzone className="file-upload-dropzone">
          Drop images here or
          <FileUpload.Trigger className="button">Choose images</FileUpload.Trigger>
        </FileUpload.Dropzone>
        <FileUpload.List className="file-upload-grid">
          {(file: File) => (
            <FileUpload.Item file={file} className="file-upload-tile">
              <FileUpload.ItemPreview className="file-upload-preview" />
              <FileUpload.ItemName className="file-upload-name" />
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
              <FileUpload.ItemRemove className="file-upload-remove">
                <RemoveIcon />
              </FileUpload.ItemRemove>
            </FileUpload.Item>
          )}
        </FileUpload.List>
      </FileUpload.Root>
      <Field.Description className="muted">Up to 4 images, 1 MB each.</Field.Description>
    </Field.Root>
  )
}
