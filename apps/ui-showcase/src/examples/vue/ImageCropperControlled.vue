<script setup lang="ts">
import { ref } from 'vue'
import type { ImageCropperCrop } from '@hamur/ui-core'
import {
  ImageCropper,
  type ImageCropperRootActions,
  type ImageCropperRootChangeEventDetails,
} from '@hamur/ui-vue/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from '../play'

const RATIOS: Record<string, number | undefined> = {
  free: undefined,
  '1:1': 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
}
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
const value = ref<ImageCropperCrop | null>(null)
const reason = ref('none yet')
const ratio = ref('free')
</script>

<template>
  <div class="stack">
    <label class="field">
      Aspect ratio
      <select v-model="ratio" class="input">
        <option v-for="key in Object.keys(RATIOS)" :key="key" :value="key">{{ key }}</option>
      </select>
    </label>
    <ImageCropper.Root
      v-model:value="value"
      class="image-cropper"
      :aspect-ratio="RATIOS[ratio]"
      :actions-ref="actionsRef"
      v-bind="play('Root')"
      @value-change="
        (_next: ImageCropperCrop | null, details: ImageCropperRootChangeEventDetails) =>
          (reason = details.reason)
      "
    >
      <ImageCropper.Viewport class="image-cropper-viewport" v-bind="play('Viewport')">
        <ImageCropper.Image
          :src="photo"
          alt="A lake at sunset below purple mountains"
          v-bind="play('Image')"
        />
        <ImageCropper.Area class="image-cropper-area" v-bind="play('Area')">
          <ImageCropper.Handle
            v-for="position in HANDLES"
            :key="position"
            class="image-cropper-handle"
            :position="position"
            v-bind="play('Handle')"
          />
        </ImageCropper.Area>
      </ImageCropper.Viewport>
    </ImageCropper.Root>
    <p class="muted">
      {{
        value
          ? `x ${value.x}, y ${value.y}, width ${value.width}, height ${value.height}`
          : 'No crop yet'
      }}
    </p>
    <p class="muted">Reason: {{ reason }}</p>
    <div class="row">
      <button class="button" type="button" @click="actionsRef.current?.reset()">Reset</button>
    </div>
  </div>
</template>
