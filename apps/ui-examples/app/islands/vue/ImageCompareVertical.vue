<script setup lang="ts">
import { ImageCompare } from '@hamur/ui-vue/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'
</script>

<template>
  <ImageCompare.Root class="image-compare" orientation="vertical" v-bind="play('Root')">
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
      aria-label="Photo before and after editing, divided top to bottom"
      v-bind="play('Handle')"
    />
  </ImageCompare.Root>
</template>
