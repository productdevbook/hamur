<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { isValidHotkey, registerHotkey } from '@hamur/ui-vue/hotkeys'

const enabled = ref(true)
const hotkey = ref('?')
const open = ref(false)
const valid = computed(() => isValidHotkey(hotkey.value))

watchEffect((onCleanup) => {
  if (!enabled.value || !valid.value) return
  onCleanup(registerHotkey(hotkey.value, () => (open.value = !open.value)))
})
</script>

<template>
  <div class="stack">
    <label class="row">
      <input v-model="enabled" type="checkbox" />
      Single-character shortcuts
    </label>
    <div class="field">
      <label for="hotkeys-help-key">Help shortcut</label>
      <input id="hotkeys-help-key" v-model="hotkey" class="input" />
      <span v-if="!valid" class="error">Not a valid hotkey</span>
    </div>
    <p class="muted">Help is {{ open ? 'open' : 'closed' }}</p>
  </div>
</template>
