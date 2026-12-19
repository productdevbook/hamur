<script setup lang="ts">
import { ref } from 'vue'
import { ImageCompare } from '@hamur/ui-vue/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

const presets = [
  { label: 'After only', value: 0 },
  { label: 'Split', value: 50 },
  { label: 'Before only', value: 100 },
]
const value = ref(50)
</script>

<template>
  <div class="stack">
    <ImageCompare.Root
      class="image-compare"
      :value="value"
      @value-change="(next: number) => (value = next)"
      v-bind="play('Root')"
    >
      <ImageCompare.Before class="image-compare-layer image-compare-before" v-bind="play('Before')">
        <img :src="photo" alt="The lake photo before editing, in muted grey" />
        <span class="image-compare-label">Before</span>
      </ImageCompare.Before>
      <ImageCompare.After class="image-compare-layer image-compare-after" v-bind="play('After')">
        <img :src="photo" alt="The lake photo after editing, in full color" />
        <span class="image-compare-label">After</span>
      </ImageCompare.After>
      <ImageCompare.Divider class="image-compare-divider" v-bind="play('Divider')" />
      <ImageCompare.Handle
        class="image-compare-handle"
        aria-label="Photo before and after editing"
        v-bind="play('Handle')"
      />
    </ImageCompare.Root>
    <div class="image-compare-actions">
      <button
        v-for="preset in presets"
        :key="preset.label"
        class="button"
        type="button"
        @click="value = preset.value"
      >
        {{ preset.label }}
      </button>
    </div>
    <p class="muted">Showing {{ value }}% of Before</p>
  </div>
</template>
