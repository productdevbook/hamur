<script setup lang="ts">
import { ref } from 'vue'
import { Presence } from '@hamur/ui-vue/presence'
import { play } from '../play'

const present = ref(false)
const status = ref('No change yet')

function onPresentChangeComplete(next: boolean) {
  status.value = next ? 'Shown, animation finished' : 'Hidden, animation finished'
}
</script>

<template>
  <div class="stack">
    <div class="actions">
      <button class="button" type="button" @click="present = !present">
        {{ present ? 'Hide panel' : 'Show panel' }}
      </button>
    </div>
    <Presence
      class="presence-panel"
      :present="present"
      keep-mounted
      v-bind="play('Presence')"
      @present-change-complete="onPresentChangeComplete"
    >
      <p>Your changes are saved as a draft.</p>
    </Presence>
    <p class="muted">{{ status }}</p>
  </div>
</template>
