import { FileUpload } from '@hamur/ui-solid/file-upload'
import { play } from './_play'

const brief = new File(['%PDF-1.7'], 'brief.pdf', { type: 'application/pdf', lastModified: 0 })

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function FileUploadExample() {
  return (
    <FileUpload.Root class="file-upload" multiple defaultValue={[brief]} {...play('Root')}>
      <FileUpload.Dropzone class="file-upload-dropzone" {...play('Dropzone')}>
        Drop files here or click to browse
      </FileUpload.Dropzone>
      <FileUpload.List class="file-upload-list" {...play('List')}>
        {(file: File) => (
          <FileUpload.Item file={file} class="file-upload-item" {...play('Item')}>
            <FileUpload.ItemName class="file-upload-name" {...play('ItemName')} />
            <FileUpload.ItemSize class="file-upload-size" {...play('ItemSize')} />
            <FileUpload.ItemRemove class="file-upload-remove" {...play('ItemRemove')}>
              <RemoveIcon />
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        )}
      </FileUpload.List>
      <FileUpload.List rejected class="file-upload-list" {...play('List')}>
        {(file: File) => (
          <FileUpload.Item file={file} class="file-upload-item" {...play('Item')}>
            <FileUpload.ItemName class="file-upload-name" {...play('ItemName')} />
            <FileUpload.ItemError class="file-upload-error" {...play('ItemError')} />
            <FileUpload.ItemRemove class="file-upload-remove" {...play('ItemRemove')}>
              <RemoveIcon />
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        )}
      </FileUpload.List>
      <FileUpload.Clear class="button file-upload-clear" {...play('Clear')}>
        Remove all
      </FileUpload.Clear>
    </FileUpload.Root>
  )
}
