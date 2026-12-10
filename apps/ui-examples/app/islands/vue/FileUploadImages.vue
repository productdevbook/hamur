<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { FileUpload } from '@hamur/ui-vue/file-upload'
</script>

<template>
  <Field.Root class="field">
    <Field.Label class="file-upload-label">Photos</Field.Label>
    <FileUpload.Root
      class="file-upload"
      multiple
      accept="image/*"
      :max-files="4"
      :max-size="1_000_000"
    >
      <FileUpload.Dropzone class="file-upload-dropzone">
        Drop images here or
        <FileUpload.Trigger class="button">Choose images</FileUpload.Trigger>
      </FileUpload.Dropzone>
      <FileUpload.List class="file-upload-grid">
        <template #item="file">
          <FileUpload.Item :file="file" class="file-upload-tile">
            <FileUpload.ItemPreview class="file-upload-preview" />
            <FileUpload.ItemName class="file-upload-name" />
            <FileUpload.ItemRemove class="file-upload-remove">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        </template>
      </FileUpload.List>
      <FileUpload.List rejected class="file-upload-list">
        <template #item="file">
          <FileUpload.Item :file="file" class="file-upload-item">
            <FileUpload.ItemName class="file-upload-name" />
            <FileUpload.ItemError class="file-upload-error" />
            <FileUpload.ItemRemove class="file-upload-remove">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        </template>
      </FileUpload.List>
    </FileUpload.Root>
    <Field.Description class="muted">Up to 4 images, 1 MB each.</Field.Description>
  </Field.Root>
</template>
