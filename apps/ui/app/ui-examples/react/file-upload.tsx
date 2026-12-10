import {
  FileUpload,
  FileUploadClear,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemError,
  FileUploadItemName,
  FileUploadItemPreview,
  FileUploadItemRemove,
  FileUploadItemSize,
  FileUploadList,
} from '@hamur/ui/react/file-upload'

// shadcn has no File Upload; the content follows the headless File Upload's demo.
export default function FileUploadDemo() {
  return (
    <FileUpload multiple accept="image/*" maxFiles={5} className="w-md max-w-full">
      <FileUploadDropzone>Drop up to five images here or click to browse</FileUploadDropzone>
      <FileUploadList>
        {(file: File) => (
          <FileUploadItem file={file}>
            <FileUploadItemPreview />
            <FileUploadItemName />
            <FileUploadItemSize />
            <FileUploadItemRemove />
          </FileUploadItem>
        )}
      </FileUploadList>
      <FileUploadList rejected>
        {(file: File) => (
          <FileUploadItem file={file}>
            <FileUploadItemName />
            <FileUploadItemError />
            <FileUploadItemRemove />
          </FileUploadItem>
        )}
      </FileUploadList>
      <FileUploadClear />
    </FileUpload>
  )
}
