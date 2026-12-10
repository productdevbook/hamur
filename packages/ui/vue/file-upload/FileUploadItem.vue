<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadItemClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

// `file` is declared because the Base UI item requires it; `status` and every other Base UI prop
// fall through.
const props = defineProps<{ class?: HTMLAttributes['class']; file: File }>()
</script>

<template>
  <FileUploadPrimitive.Item
    :file="file"
    data-slot="file-upload-item"
    :class="cn(fileUploadItemClassName, props.class)"
  >
    <slot />
  </FileUploadPrimitive.Item>
</template>
