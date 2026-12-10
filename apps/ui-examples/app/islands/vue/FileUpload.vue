<script setup lang="ts">
import { FileUpload } from '@hamur/ui-vue/file-upload'
import { play } from './_play'

const brief = new File(['%PDF-1.7'], 'brief.pdf', { type: 'application/pdf', lastModified: 0 })
</script>

<template>
  <FileUpload.Root class="file-upload" multiple :default-value="[brief]" v-bind="play('Root')">
    <FileUpload.Dropzone class="file-upload-dropzone" v-bind="play('Dropzone')">
      Drop files here or click to browse
    </FileUpload.Dropzone>
    <FileUpload.List class="file-upload-list" v-bind="play('List')">
      <template #item="file">
        <FileUpload.Item :file="file" class="file-upload-item" v-bind="play('Item')">
          <FileUpload.ItemName class="file-upload-name" v-bind="play('ItemName')" />
          <FileUpload.ItemSize class="file-upload-size" v-bind="play('ItemSize')" />
          <FileUpload.ItemRemove class="file-upload-remove" v-bind="play('ItemRemove')">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </FileUpload.ItemRemove>
        </FileUpload.Item>
      </template>
    </FileUpload.List>
    <FileUpload.List rejected class="file-upload-list" v-bind="play('List')">
      <template #item="file">
        <FileUpload.Item :file="file" class="file-upload-item" v-bind="play('Item')">
          <FileUpload.ItemName class="file-upload-name" v-bind="play('ItemName')" />
          <FileUpload.ItemError class="file-upload-error" v-bind="play('ItemError')" />
          <FileUpload.ItemRemove class="file-upload-remove" v-bind="play('ItemRemove')">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </FileUpload.ItemRemove>
        </FileUpload.Item>
      </template>
    </FileUpload.List>
    <FileUpload.Clear class="button file-upload-clear" v-bind="play('Clear')">
      Remove all
    </FileUpload.Clear>
  </FileUpload.Root>
</template>
