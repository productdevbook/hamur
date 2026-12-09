<script lang="ts">
  import {
    FileUpload,
    FileUploadClear,
    FileUploadDropzone,
    FileUploadItem,
    FileUploadItemName,
    FileUploadItemRemove,
    FileUploadItemSize,
    FileUploadList,
    FileUploadTrigger,
  } from '../../../svelte/file-upload'

  let { files, class: className }: { files: File[]; class?: string } = $props()
</script>

<FileUpload multiple defaultValue={files} class={className}>
  <FileUploadDropzone />
  <FileUploadTrigger>Browse</FileUploadTrigger>
  <FileUploadList>
    {#snippet children(file: File)}
      <FileUploadItem {file}>
        <FileUploadItemName />
        <FileUploadItemSize />
        <FileUploadItemRemove />
      </FileUploadItem>
    {/snippet}
  </FileUploadList>
  <FileUploadClear />
</FileUpload>
