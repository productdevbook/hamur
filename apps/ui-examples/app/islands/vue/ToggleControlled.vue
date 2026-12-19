<script setup lang="ts">
import { ref } from 'vue'
import { Toggle } from '@hamur/ui-vue/toggle'
import { play } from './_play'

const muted = ref(false)
</script>

<template>
  <div class="stack">
    <div class="row">
      <Toggle
        class="toggle"
        :pressed="muted"
        @pressed-change="(next: boolean) => (muted = next)"
        v-bind="play('Toggle')"
      >
        Mute
      </Toggle>
      <button class="button" type="button" @click="muted = false">Unmute</button>
    </div>
    <p class="muted">Notifications are {{ muted ? 'muted' : 'on' }}</p>
  </div>
</template>
