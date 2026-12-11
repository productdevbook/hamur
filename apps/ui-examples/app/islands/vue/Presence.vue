<script setup lang="ts">
import { ref } from 'vue'
import { Presence } from '@hamur/ui-vue/presence'
import { play } from './_play'

const present = ref(false)
</script>

<template>
  <div class="stack">
    <div class="actions">
      <button class="button" type="button" :aria-expanded="present" @click="present = !present">
        {{ present ? 'Hide panel' : 'Show panel' }}
      </button>
    </div>
    <Presence class="presence-panel" :present="present" v-bind="play('Presence')">
      <p>Your changes are saved as a draft.</p>
    </Presence>
  </div>
</template>
