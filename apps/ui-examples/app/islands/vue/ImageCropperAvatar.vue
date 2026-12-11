<script setup lang="ts">
import { ref } from 'vue'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-vue/image-cropper'
import { Slider } from '@hamur/ui-vue/slider'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

const zoom = ref(1)
const value = ref<ImageCropperCrop | null>(null)
</script>

<template>
  <div class="stack">
    <ImageCropper.Root
      v-model:zoom="zoom"
      class="image-cropper"
      fixed-area
      shape="circle"
      :aspect-ratio="1"
      :labels="{ root: 'Profile photo', area: 'Profile photo crop' }"
      v-bind="play('Root')"
      @value-change="(next: ImageCropperCrop | null) => (value = next)"
    >
      <ImageCropper.Viewport class="image-cropper-viewport" v-bind="play('Viewport')">
        <ImageCropper.Image
          :src="photo"
          alt="A lake at sunset below purple mountains"
          v-bind="play('Image')"
        />
        <ImageCropper.Area class="image-cropper-area" v-bind="play('Area')" />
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
    <p class="muted">
      {{ value ? `Square of ${value.width} px at ${value.x}, ${value.y}` : 'Loading the photo' }}
    </p>
  </div>
</template>
