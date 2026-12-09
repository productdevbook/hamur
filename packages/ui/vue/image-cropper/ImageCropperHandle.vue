<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  ImageCropper as ImageCropperPrimitive,
  type ImageCropperHandleState,
} from '@hamur/ui-vue/image-cropper'
import { imageCropperHandleClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  position: ImageCropperHandleState['position']
}>()
</script>

<template>
  <ImageCropperPrimitive.Handle
    data-slot="image-cropper-handle"
    :position="props.position"
    :class="cn(imageCropperHandleClassName, props.class)"
  >
    <slot />
  </ImageCropperPrimitive.Handle>
</template>
