<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { fileUploadItemNameClassName } from '../../styles/file-upload.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: it shows the file's name only without a default
// slot, which a template's `<slot />` would always pass.
const element = () =>
  h(
    FileUploadPrimitive.ItemName,
    {
      'data-slot': 'file-upload-item-name',
      ...attrs,
      class: cn(fileUploadItemNameClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
