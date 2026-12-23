<script setup lang="ts">
import { ref } from 'vue'
import { Log } from '@hamur/ui-vue/log'
import { play } from './_play'

const steps = [
  'Resolving packages',
  'Restored 214 files from the cache of the previous run',
  'Compiling src',
  'Running tests',
  'Bundling for the browser',
  'Uploading the preview',
]
const time = (index: number) =>
  `12:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`
const added = (count: number) => (count === 1 ? '1 new line' : `${count} new lines`)

const count = ref(24)
const following = ref(true)
</script>

<template>
  <div class="stack">
    <Log.Root
      class="log-box"
      announce="count"
      :labels="{ added }"
      :following="following"
      @following-change="(next: boolean) => (following = next)"
      v-bind="play('Root')"
    >
      <Log.Viewport
        class="log-viewport log-mono"
        aria-label="Build output"
        render-before-hydration
        v-bind="play('Viewport')"
      >
        <Log.Content v-bind="play('Content')">
          <Log.Item v-for="index in count" :key="index" class="log-line" v-bind="play('Item')">
            <span class="log-time">{{ time(index - 1) }}</span>
            {{ steps[(index - 1) % steps.length] }}
          </Log.Item>
        </Log.Content>
      </Log.Viewport>
      <Log.JumpToEnd class="button log-jump" v-bind="play('JumpToEnd')" />
      <Log.Status v-bind="play('Status')" />
    </Log.Root>
    <div class="row">
      <button type="button" class="button" @click="count += 5">Add 5 lines</button>
      <button type="button" class="button" @click="following = !following">
        {{ following ? 'Pause' : 'Follow' }}
      </button>
    </div>
    <p class="muted">{{ count }} lines, {{ following ? 'following the end' : 'paused' }}</p>
  </div>
</template>
