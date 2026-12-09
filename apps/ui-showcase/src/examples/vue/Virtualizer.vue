<script setup lang="ts">
import { ref } from 'vue'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'
import { play } from '../play'

const levels = ['info', 'warn', 'info', 'error']
const messages = [
  'Build started',
  'Restored 214 files from the cache of the previous run',
  'Tests passed',
  'The bundle grew by 1.2 kB; the largest chunk is still the date picker, which pulls in its calendar grid and the locale tables',
  'Deployed the preview',
  'Retrying the upload after a timeout from the storage service, attempt 2 of 3',
  'Lint found no problems',
]
const entries = Array.from({ length: 10000 }, (_, index) => index + 1)
const range = ref({ start: 0, end: 15 })
</script>

<template>
  <div class="stack">
    <Virtualizer
      class="virtualizer-list"
      style="height: 280px"
      role="list"
      aria-label="Build log"
      tabindex="0"
      :items="entries"
      :estimated-item-height="52"
      @range-change="range = $event"
      v-bind="play('Virtualizer')"
    >
      <template #default="{ item, props }">
        <div v-bind="props" role="listitem" class="virtualizer-row">
          <span class="virtualizer-row-meta">#{{ item }} · {{ levels[item % levels.length] }}</span>
          <span>{{ messages[item % messages.length] }}</span>
          <span v-if="item % 3 === 0" class="virtualizer-row-meta"
            >Took {{ (item % 90) + 10 }} ms</span
          >
        </div>
      </template>
    </Virtualizer>
    <p class="muted">Rendered rows {{ range.start + 1 }} to {{ range.end }} of 10,000</p>
  </div>
</template>
