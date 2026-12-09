<script setup lang="ts">
import { ref } from 'vue'
import { FocusTrap } from '@hamur/ui-vue/focus-trap'
import { play } from '../play'

const open = ref(false)
</script>

<template>
  <div class="stack">
    <button class="button" type="button" @click="open = true">Open panel</button>
    <template v-if="open">
      <div class="backdrop" />
      <FocusTrap
        class="focus-trap-panel"
        role="group"
        aria-label="Quick note"
        @active-change="(active: boolean) => !active && (open = false)"
        v-bind="play('FocusTrap')"
      >
        <h2 class="dialog-title">Quick note</h2>
        <p class="muted">Tab stays in this panel and the page behind it is inert.</p>
        <label class="field">
          <span class="select-label">Title</span>
          <input class="input" />
        </label>
        <div class="actions">
          <button class="button" type="button" @click="open = false">Cancel</button>
          <button class="button" type="button" @click="open = false">Save</button>
        </div>
      </FocusTrap>
    </template>
  </div>
</template>
