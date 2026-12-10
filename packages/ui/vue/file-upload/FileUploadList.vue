<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadListClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the `item` slot, or a default slot that takes the file, once per file.
const element = () =>
  h(
    FileUploadPrimitive.List,
    { 'data-slot': 'file-upload-list', ...attrs, class: cn(fileUploadListClassName, props.class) },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
