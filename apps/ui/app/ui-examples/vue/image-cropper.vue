<script setup lang="ts">
import { ref } from 'vue'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { Button } from '@/components/ui/button'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '@/components/ui/image-cropper'
import { Slider } from '@/components/ui/slider'
import photo from '../../../../ui-examples/app/assets/image-cropper-photo.jpg'

const HANDLES = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const

const zoom = ref(1)
const rotation = ref(0)
const flip = ref<ImageCropperFlip>('none')
function turn(by: number) {
  rotation.value = 180 - ((((180 - rotation.value - by) % 360) + 360) % 360)
}
function flipAlong(axis: 'horizontal' | 'vertical') {
  const next = getImageCropperScreenFlip({ rotation: rotation.value, flip: flip.value }, axis)
  rotation.value = next.rotation
  flip.value = next.flip
}
</script>

<template>
  <div class="grid w-full max-w-md gap-4">
    <ImageCropper v-model:zoom="zoom" v-model:rotation="rotation" v-model:flip="flip">
      <ImageCropperViewport class="h-72">
        <ImageCropperImage :src="photo" alt="A lake at sunset below purple mountains" />
        <ImageCropperArea>
          <ImageCropperGrid />
          <ImageCropperHandle v-for="position in HANDLES" :key="position" :position="position" />
        </ImageCropperArea>
      </ImageCropperViewport>
      <ImageCropperStatus />
    </ImageCropper>
    <Slider
      :value="[zoom]"
      :min="1"
      :max="5"
      :step="0.1"
      aria-label="Zoom"
      @update:value="(value: number | number[]) => (zoom = (value as number[])[0])"
    />
    <Slider
      :value="[rotation]"
      :min="-180"
      :max="180"
      :step="1"
      aria-label="Rotation"
      @update:value="(value: number | number[]) => (rotation = (value as number[])[0])"
    />
    <div class="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" @click="turn(-90)">Rotate left</Button>
      <Button variant="outline" size="sm" @click="turn(90)">Rotate right</Button>
      <Button variant="outline" size="sm" @click="flipAlong('horizontal')">Flip horizontal</Button>
      <Button variant="outline" size="sm" @click="flipAlong('vertical')">Flip vertical</Button>
    </div>
  </div>
</template>
