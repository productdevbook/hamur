<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadItemPreviewClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FileUploadPrimitive.ItemPreview
    data-slot="file-upload-item-preview"
    :class="cn(fileUploadItemPreviewClassName, props.class)"
  />
</template>
