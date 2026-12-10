<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCropper as ImageCropperPrimitive } from '@hamur/ui-vue/image-cropper'
import { imageCropperImageClassName } from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageCropperPrimitive.Image
    data-slot="image-cropper-image"
    :class="cn(imageCropperImageClassName, props.class)"
  />
</template>
