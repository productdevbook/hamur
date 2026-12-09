<script setup lang="ts">
import { ref } from 'vue'
import { Toggle } from '@hamur/ui-vue/toggle'
import { play } from '../play'

const pressed = ref(false)
</script>

<template>
  <div class="stack">
    <div class="row">
      <Toggle
        class="toggle"
        aria-label="Bold"
        @pressed-change="(next: boolean) => (pressed = next)"
        v-bind="play('Toggle')"
      >
        Bold
      </Toggle>
      <Toggle class="toggle" aria-label="Italic" disabled v-bind="play('Toggle')">Italic</Toggle>
    </div>
    <p class="muted">Bold is {{ pressed ? 'on' : 'off' }}</p>
  </div>
</template>
