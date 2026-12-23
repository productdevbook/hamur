<script setup lang="ts">
import { ref, watch } from 'vue'
import { LoadingOverlay } from '@hamur/ui-vue/loading-overlay'
import { play } from './_play'

const loading = ref(false)
const note = ref('')

watch(loading, (value, _, onCleanup) => {
  if (!value) return
  const timer = setTimeout(() => (loading.value = false), 2000)
  onCleanup(() => clearTimeout(timer))
})

function save() {
  note.value = ''
  loading.value = true
}

function handleBlockedChange(blocked: boolean) {
  if (!blocked) note.value = 'Address saved.'
}
</script>

<template>
  <div class="loading-overlay-demo">
    <LoadingOverlay.Root
      class="loading-overlay"
      :loading="loading"
      @blocked-change="handleBlockedChange"
      v-bind="play('Root')"
    >
      <LoadingOverlay.Content class="loading-overlay-content" v-bind="play('Content')">
        <form class="loading-overlay-form" aria-label="Delivery address" @submit.prevent="save">
          <label class="loading-overlay-field">
            Name
            <input class="input" name="name" value="Ada Lovelace" />
          </label>
          <label class="loading-overlay-field">
            City
            <input class="input" name="city" value="London" />
          </label>
          <button type="submit" class="button">
            Save
          </button>
        </form>
      </LoadingOverlay.Content>
      <LoadingOverlay.Overlay class="loading-overlay-veil" v-bind="play('Overlay')">
        <span class="loading-overlay-spinner" aria-hidden="true" />
        Saving
      </LoadingOverlay.Overlay>
    </LoadingOverlay.Root>
    <p class="loading-overlay-note">{{ note }}</p>
  </div>
</template>
