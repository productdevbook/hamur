<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-vue/image-cropper'
import { imageCropperGridClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageCropperPrimitive.Grid
    data-slot="image-cropper-grid"
    :class="cn(imageCropperGridClassName, props.class)"
  >
    <slot />
  </ImageCropperPrimitive.Grid>
</template>
