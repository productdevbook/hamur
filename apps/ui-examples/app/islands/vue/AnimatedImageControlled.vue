<script setup lang="ts">
import { computed, ref } from 'vue'
import { AnimatedImage } from '@hamur/ui-vue/animated-image'
import ball from '../../assets/animated-image-ball.gif'
import { play } from './_play'

const BALLS = ['First bouncing ball', 'Second bouncing ball']
const playing = ref([true, true])
const any = computed(() => playing.value.some(Boolean))

function toggleAll() {
  const next = !any.value
  playing.value = playing.value.map(() => next)
}
</script>

<template>
  <div class="animated-image-demo">
    <button type="button" class="button" @click="toggleAll">
      {{ any ? 'Stop all' : 'Play all' }}
    </button>
    <div class="animated-image-pair">
      <AnimatedImage.Root
        v-for="(name, index) in BALLS"
        :key="name"
        class="animated-image"
        :playing="playing[index]"
        @playing-change="(next: boolean) => (playing[index] = next)"
        v-bind="play('Root')"
      >
        <AnimatedImage.PlayControl class="animated-image-control" v-bind="play('PlayControl')">
          <svg class="animated-image-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3h2.5v10H5zM10 3h2.5v10H10z" />
          </svg>
          <svg class="animated-image-icon-play" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 3l8 5-8 5z" />
          </svg>
        </AnimatedImage.PlayControl>
        <AnimatedImage.Image
          class="animated-image-img"
          :src="ball"
          :alt="name"
          :width="240"
          :height="160"
          v-bind="play('Image')"
        />
        <AnimatedImage.Still class="animated-image-still" v-bind="play('Still')" />
      </AnimatedImage.Root>
    </div>
  </div>
</template>
