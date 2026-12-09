<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import {
  fileUploadDropzoneClassName,
  fileUploadDropzoneIconClassName,
} from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FileUploadPrimitive.Dropzone
    data-slot="file-upload-dropzone"
    :class="cn(fileUploadDropzoneClassName, props.class)"
  >
    <span :class="fileUploadDropzoneIconClassName">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12" />
        <path d="m17 8-5-5-5 5" />
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      </svg>
    </span>
    <slot>Drag files here or click to browse</slot>
  </FileUploadPrimitive.Dropzone>
</template>
