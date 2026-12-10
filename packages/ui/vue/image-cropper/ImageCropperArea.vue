<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-vue/image-cropper'
import { imageCropperAreaClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageCropperPrimitive.Area
    data-slot="image-cropper-area"
    :class="cn(imageCropperAreaClassName, props.class)"
  >
    <slot />
  </ImageCropperPrimitive.Area>
</template>
