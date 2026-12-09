<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-vue/image-cropper'
import { imageCropperClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageCropperPrimitive.Root
    data-slot="image-cropper"
    :class="cn(imageCropperClassName, props.class)"
  >
    <slot />
  </ImageCropperPrimitive.Root>
</template>
