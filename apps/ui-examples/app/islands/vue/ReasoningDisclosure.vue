<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { ReasoningDisclosure } from '@hamur/ui-vue/reasoning-disclosure'
import { play } from './_play'

type Status = 'running' | 'done' | 'error'

const steps = [
  'Reading the question.',
  'It asks why the nightly build is slow.',
  'The log shows that the cache was not restored.',
  'The cache key includes the date, so it changes every night.',
  'A key made from the lockfile would be restored.',
  'Checking that nothing else reads the date.',
  'Writing the answer.',
]
const labels = { running: 'Thinking', done: 'Thought for', error: 'Stopped after' }

const run = ref(0)
const status = ref<Status>('done')
const written = ref(steps.length)
let timer: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => clearInterval(timer))

function start(outcome: Status) {
  clearInterval(timer)
  const last = outcome === 'error' ? 4 : steps.length
  run.value += 1
  status.value = 'running'
  written.value = 0
  timer = setInterval(() => {
    written.value += 1
    if (written.value === last) {
      clearInterval(timer)
      status.value = outcome
    }
  }, 700)
}
</script>

<template>
  <div class="stack">
    <ReasoningDisclosure.Root
      :key="run"
      class="reasoning-box"
      :status="status"
      :duration="run === 0 ? 12000 : undefined"
      v-bind="play('Root')"
    >
      <ReasoningDisclosure.Trigger class="reasoning-trigger" v-bind="play('Trigger')">
        <span class="reasoning-label">{{ labels[status] }}</span
        >{{ ' ' }}
        <ReasoningDisclosure.Time class="reasoning-time" v-bind="play('Time')" />
      </ReasoningDisclosure.Trigger>
      <ReasoningDisclosure.Panel class="reasoning-panel" v-bind="play('Panel')">
        <ReasoningDisclosure.Viewport class="reasoning-viewport" v-bind="play('Viewport')">
          <p v-for="step in steps.slice(0, written)" :key="step" class="reasoning-step">
            {{ step }}
          </p>
        </ReasoningDisclosure.Viewport>
      </ReasoningDisclosure.Panel>
      <ReasoningDisclosure.Status v-bind="play('Status')" />
    </ReasoningDisclosure.Root>
    <div class="row">
      <button type="button" class="button" @click="start('done')">Run</button>
      <button type="button" class="button" @click="start('error')">Run and fail</button>
    </div>
  </div>
</template>
