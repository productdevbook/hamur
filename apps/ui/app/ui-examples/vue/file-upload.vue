<script setup lang="ts">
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
} from '@/components/ui/file-upload'
</script>

<!-- shadcn has no File Upload; the content follows the headless File Upload's demo. -->
<template>
  <FileUpload multiple accept="image/*" :max-files="5" class="w-md max-w-full">
    <FileUploadDropzone>Drop up to five images here or click to browse</FileUploadDropzone>
    <FileUploadList>
      <template #item="file">
        <FileUploadItem :file="file">
          <FileUploadItemPreview />
          <FileUploadItemName />
          <FileUploadItemSize />
          <FileUploadItemRemove />
        </FileUploadItem>
      </template>
    </FileUploadList>
    <FileUploadList rejected>
      <template #item="file">
        <FileUploadItem :file="file">
          <FileUploadItemName />
          <FileUploadItemError />
          <FileUploadItemRemove />
        </FileUploadItem>
      </template>
    </FileUploadList>
    <FileUploadClear />
  </FileUpload>
</template>
