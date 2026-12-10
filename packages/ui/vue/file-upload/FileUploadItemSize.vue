<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadItemSizeClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it calls the default slot with the formatted size and the bytes.
const element = () =>
  h(
    FileUploadPrimitive.ItemSize,
    {
      'data-slot': 'file-upload-item-size',
      ...attrs,
      class: cn(fileUploadItemSizeClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
