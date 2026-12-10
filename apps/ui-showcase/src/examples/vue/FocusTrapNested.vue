<script setup lang="ts">
import { ref } from 'vue'
import { FocusTrap } from '@hamur/ui-vue/focus-trap'

const open = ref(false)
const confirming = ref(false)

function openSettings() {
  confirming.value = false
  open.value = true
}
</script>

<template>
  <div class="stack">
    <button class="button" type="button" @click="openSettings">Open settings</button>
    <FocusTrap
      v-if="open"
      class="focus-trap-region"
      role="group"
      aria-label="Settings"
      @active-change="(active: boolean) => !active && (open = false)"
    >
      <h2 class="dialog-title">Settings</h2>
      <label class="row">
        <input type="checkbox" checked />
        Email me a weekly summary
      </label>
      <div class="actions">
        <button class="button" type="button" @click="confirming = true">Reset all</button>
        <button class="button" type="button" @click="open = false">Close</button>
      </div>
      <FocusTrap
        v-if="confirming"
        class="focus-trap-region"
        role="group"
        aria-label="Reset all settings?"
        @active-change="(active: boolean) => !active && (confirming = false)"
      >
        <p class="muted">Reset all settings? Escape closes this panel first.</p>
        <div class="actions">
          <button class="button" type="button" @click="confirming = false">Keep</button>
          <button class="button danger" type="button" @click="confirming = false">Reset</button>
        </div>
      </FocusTrap>
    </FocusTrap>
  </div>
</template>
