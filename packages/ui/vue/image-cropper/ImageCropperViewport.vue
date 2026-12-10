<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-vue/image-cropper'
import { imageCropperViewportClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageCropperPrimitive.Viewport
    data-slot="image-cropper-viewport"
    :class="cn(imageCropperViewportClassName, props.class)"
  >
    <slot />
  </ImageCropperPrimitive.Viewport>
</template>
