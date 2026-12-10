<script setup lang="ts">
import { ref } from 'vue'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-vue/image-cropper'
import { Slider } from '@hamur/ui-vue/slider'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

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

const actionsRef: { current: ImageCropperRootActions | null } = { current: null }
const zoom = ref(1)
const rotation = ref(0)
const flip = ref<ImageCropperFlip>('none')
const result = ref<string | null>(null)

function turn(by: number) {
  rotation.value = 180 - ((((180 - rotation.value - by) % 360) + 360) % 360)
}
function flipAlong(axis: 'horizontal' | 'vertical') {
  const next = getImageCropperScreenFlip({ rotation: rotation.value, flip: flip.value }, axis)
  rotation.value = next.rotation
  flip.value = next.flip
}
async function crop() {
  const blob = await actionsRef.current!.toBlob()
  if (result.value) URL.revokeObjectURL(result.value)
  result.value = URL.createObjectURL(blob)
}
</script>

<template>
  <div class="stack">
    <ImageCropper.Root
      v-model:zoom="zoom"
      v-model:rotation="rotation"
      v-model:flip="flip"
      class="image-cropper"
      :actions-ref="actionsRef"
      v-bind="play('Root')"
    >
      <ImageCropper.Viewport class="image-cropper-viewport" v-bind="play('Viewport')">
        <ImageCropper.Image
          :src="photo"
          alt="A lake at sunset below purple mountains"
          v-bind="play('Image')"
        />
        <ImageCropper.Area class="image-cropper-area" v-bind="play('Area')">
          <ImageCropper.Grid class="image-cropper-grid" v-bind="play('Grid')" />
          <ImageCropper.Handle
            v-for="position in HANDLES"
            :key="position"
            class="image-cropper-handle"
            :position="position"
            v-bind="play('Handle')"
          />
        </ImageCropper.Area>
      </ImageCropper.Viewport>
      <ImageCropper.Status v-bind="play('Status')" />
    </ImageCropper.Root>
    <Slider.Root v-model:value="zoom" class="slider" :min="1" :max="5" :step="0.1">
      <div class="slider-head">
        <Slider.Label>Zoom</Slider.Label>
        <span class="muted">{{ Math.round(zoom * 100) }}%</span>
      </div>
      <Slider.Control class="slider-control">
        <Slider.Track class="slider-track">
          <Slider.Indicator class="slider-indicator" />
          <Slider.Thumb class="slider-thumb" aria-label="Zoom" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
    <div class="row image-cropper-toolbar">
      <button class="button" type="button" @click="turn(-90)">Rotate left</button>
      <button class="button" type="button" @click="turn(90)">Rotate right</button>
      <button class="button" type="button" @click="flipAlong('horizontal')">Flip horizontal</button>
      <button class="button" type="button" @click="flipAlong('vertical')">Flip vertical</button>
      <button class="button" type="button" @click="crop">Crop</button>
    </div>
    <p class="muted">Rotation: {{ rotation }}°. Flip: {{ flip }}.</p>
    <img v-if="result" class="image-cropper-result" :src="result" alt="The cropped image" />
  </div>
</template>
