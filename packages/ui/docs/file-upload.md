# File Upload

A drop zone and a list of picked files, each with its preview, name, size, error and a remove button.

## Usage

Put `FileUploadDropzone` (an upload icon over your text, or a default one) and `FileUploadTrigger` inside `FileUpload`, then a `FileUploadList` whose function child renders one `FileUploadItem` per file with `FileUploadItemPreview`, `FileUploadItemName`, `FileUploadItemSize` and `FileUploadItemRemove`; a second list with `rejected` shows the files that were not added, with `FileUploadItemError`. `FileUploadClear` removes every file. The Dropzone turns `primary` while files are dragged over it and `destructive` when they would be rejected. The picker, drag and drop, paste, the checks, the announcements and the form value come from the headless [File Upload](/docs/file-upload).

## Examples

| Example | Shows                                                          |
| ------- | -------------------------------------------------------------- |
| Default | A drop zone for up to five images, the files and the rejected. |

## Notes

Each file is laid out as an [Attachment](/ui/components/attachment) card: the preview as its image, the name as its title, the size or the error as its description, the remove button as its action. This item takes Base UI's component ID as its slug and one name per Base UI part.
