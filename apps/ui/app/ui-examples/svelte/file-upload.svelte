<script lang="ts">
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
  } from '#lib/components/ui/file-upload/index.js'
</script>

<!-- shadcn has no File Upload; the content follows the headless File Upload's demo. -->
<FileUpload multiple accept="image/*" maxFiles={5} class="w-md max-w-full">
  <FileUploadDropzone>Drop up to five images here or click to browse</FileUploadDropzone>
  <FileUploadList>
    {#snippet children(file: File)}
      <FileUploadItem {file}>
        <FileUploadItemPreview />
        <FileUploadItemName />
        <FileUploadItemSize />
        <FileUploadItemRemove />
      </FileUploadItem>
    {/snippet}
  </FileUploadList>
  <FileUploadList rejected>
    {#snippet children(file: File)}
      <FileUploadItem {file}>
        <FileUploadItemName />
        <FileUploadItemError />
        <FileUploadItemRemove />
      </FileUploadItem>
    {/snippet}
  </FileUploadList>
  <FileUploadClear />
</FileUpload>
