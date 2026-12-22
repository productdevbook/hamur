<script setup lang="ts">
import { ref, watch } from 'vue'
import { LoadingOverlay } from '@hamur/ui-vue/loading-overlay'
import { Progress } from '@hamur/ui-vue/progress'
import { play } from './_play'

const loading = ref(false)
const done = ref(0)
const note = ref('')

watch(loading, (value, _, onCleanup) => {
  if (!value) return
  let next = 0
  const timer = setInterval(() => {
    next += 10
    done.value = next
    if (next >= 100) finish('Imported 120 contacts.')
  }, 300)
  onCleanup(() => clearInterval(timer))
})

function start() {
  done.value = 0
  note.value = ''
  loading.value = true
}

function finish(text: string) {
  loading.value = false
  note.value = text
}
</script>

<template>
  <div class="loading-overlay-demo">
    <LoadingOverlay.Root
      class="loading-overlay"
      :loading="loading"
      :labels="{ loading: 'Importing contacts' }"
      v-bind="play('Root')"
    >
      <LoadingOverlay.Content class="loading-overlay-content" v-bind="play('Content')">
        <div class="loading-overlay-form">
          <p class="loading-overlay-note">contacts.csv holds 120 contacts.</p>
          <button
            type="button"
            class="button"
            @click="start"
          >
            Import contacts
          </button>
        </div>
      </LoadingOverlay.Content>
      <LoadingOverlay.Overlay class="loading-overlay-veil" v-bind="play('Overlay')">
        <Progress.Root class="loading-overlay-progress" :value="done">
          <Progress.Label>Importing</Progress.Label>
          <Progress.Track class="loading-overlay-track">
            <Progress.Indicator class="loading-overlay-fill" />
          </Progress.Track>
        </Progress.Root>
        <button
          type="button"
          class="button"
          @click="finish('Import cancelled.')"
        >
          Cancel
        </button>
      </LoadingOverlay.Overlay>
    </LoadingOverlay.Root>
    <p class="loading-overlay-note">{{ note }}</p>
  </div>
</template>
