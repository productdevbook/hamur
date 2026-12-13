<script setup lang="ts">
import { ref } from 'vue'
import { Lightbox } from '@hamur/ui-vue/lightbox'
import { play } from './_play'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

const photos = [
  {
    src: scene('#f4b27a', '#2f4f5f', '#ffe9b0', 1200, 800),
    alt: 'Sunrise over a still lake',
    caption: 'Lake at dawn',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#9cc6e8', '#d9a066', '#fff6d5', 1200, 800),
    alt: 'Sand dunes under a clear sky',
    caption: 'Dunes at noon',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#3b2d5c', '#1d1a2b', '#f7c873', 1200, 800),
    alt: 'Hills under a dusk sky',
    caption: 'Hills at dusk',
    width: 1200,
    height: 800,
  },
]

const open = ref(false)
const value = ref(0)

function showLast() {
  value.value = photos.length - 1
  open.value = true
}
</script>

<template>
  <div class="stack">
    <Lightbox.Root
      :items="photos"
      :open="open"
      :value="value"
      loop
      @open-change="(next: boolean) => (open = next)"
      @value-change="(next: number) => (value = next)"
      v-bind="play('Root')"
    >
      <div class="lightbox-gallery">
        <Lightbox.Trigger
          v-for="(photo, index) in photos"
          :key="photo.caption"
          :index="index"
          class="lightbox-trigger"
          v-bind="play('Trigger')"
        >
          <img :src="photo.src" :alt="photo.alt" />
        </Lightbox.Trigger>
      </div>
      <Lightbox.Portal v-bind="play('Portal')">
        <Lightbox.Backdrop class="lightbox-backdrop" v-bind="play('Backdrop')" />
        <Lightbox.Popup class="lightbox" v-bind="play('Popup')">
          <div class="lightbox-bar">
            <Lightbox.Value class="lightbox-value" v-bind="play('Value')" />
            <Lightbox.Close class="lightbox-button lightbox-close" v-bind="play('Close')" />
          </div>
          <div class="lightbox-stage">
            <Lightbox.Viewport class="lightbox-viewport" v-bind="play('Viewport')">
              <template #item="{ item, index }">
                <Lightbox.Slide :index="index" class="lightbox-slide" v-bind="play('Slide')">
                  <Lightbox.Image :index="index" class="lightbox-image" v-bind="play('Image')" />
                  <Lightbox.Caption
                    :index="index"
                    class="lightbox-caption"
                    v-bind="play('Caption')"
                  >
                    {{ item.caption }}
                  </Lightbox.Caption>
                </Lightbox.Slide>
              </template>
            </Lightbox.Viewport>
            <Lightbox.Previous
              class="lightbox-button lightbox-arrow lightbox-previous"
              v-bind="play('Previous')"
            />
            <Lightbox.Next
              class="lightbox-button lightbox-arrow lightbox-next"
              v-bind="play('Next')"
            />
          </div>
        </Lightbox.Popup>
      </Lightbox.Portal>
    </Lightbox.Root>
    <div class="row">
      <button type="button" class="button" @click="showLast">Show the last photo</button>
    </div>
    <p class="muted">
      {{ open ? 'Open' : 'Closed' }}, photo {{ value + 1 }} of {{ photos.length }}:
      {{ photos[value].caption }}
    </p>
  </div>
</template>
