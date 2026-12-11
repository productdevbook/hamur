import { FileUpload } from '@hamur/ui-react/file-upload'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function FileUploadCompactExample() {
  return (
    <FileUpload.Root className="file-upload-compact" accept="image/*">
      <FileUpload.Trigger className="button">Upload avatar</FileUpload.Trigger>
      <FileUpload.List className="file-upload-inline">
        {(file: File) => (
          <FileUpload.Item file={file} className="file-upload-chip">
            <FileUpload.ItemName className="file-upload-name" />
            <FileUpload.ItemSize className="file-upload-size" />
            <FileUpload.ItemRemove className="file-upload-remove">
              <RemoveIcon />
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        )}
      </FileUpload.List>
      <FileUpload.List rejected className="file-upload-inline">
        {(file: File) => (
          <FileUpload.Item file={file} className="file-upload-chip">
            <FileUpload.ItemName className="file-upload-name" />
            <FileUpload.ItemError className="file-upload-error" />
            <FileUpload.ItemRemove className="file-upload-remove">
              <RemoveIcon />
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        )}
      </FileUpload.List>
    </FileUpload.Root>
  )
}
