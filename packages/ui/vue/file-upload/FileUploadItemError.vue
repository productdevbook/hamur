<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadItemErrorClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the errors.
const element = () =>
  h(
    FileUploadPrimitive.ItemError,
    {
      'data-slot': 'file-upload-item-error',
      ...attrs,
      class: cn(fileUploadItemErrorClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
