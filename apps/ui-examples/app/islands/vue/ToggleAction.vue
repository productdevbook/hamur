<script setup lang="ts">
import { ref } from 'vue'
import { Toggle } from '@hamur/ui-vue/toggle'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const status = ref('Every second save fails, so you can see the toggle go back.')
const error = ref('')
let saves = 0

function started() {
  error.value = ''
  status.value = 'Saving…'
}
async function save() {
  saves += 1
  const fails = saves % 2 === 0
  await wait(700)
  if (fails) throw new Error('offline')
  status.value = 'Saved'
}
function failed() {
  status.value = 'Not saved'
  error.value = 'Could not save. The toggle is back to its last saved state.'
}
</script>

<template>
  <div class="stack">
    <Toggle
      class="toggle"
      :pressed-change-action="save"
      :on-action-error="failed"
      @pressed-change="started"
      v-bind="play('Toggle')"
    >
      Follow
    </Toggle>
    <p class="muted" role="status">{{ status }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>
