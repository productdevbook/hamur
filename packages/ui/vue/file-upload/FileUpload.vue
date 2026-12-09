<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value` and every
// Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FileUploadPrimitive.Root data-slot="file-upload" :class="cn(fileUploadClassName, props.class)">
    <slot />
  </FileUploadPrimitive.Root>
</template>
