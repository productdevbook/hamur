<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { FileUpload as FileUploadPrimitive } from '@hamur/ui-vue/file-upload'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <FileUploadPrimitive.Trigger
    data-slot="file-upload-trigger"
    :class="cn(buttonVariants({ variant, size, class: props.class }))"
  >
    <slot />
  </FileUploadPrimitive.Trigger>
</template>
