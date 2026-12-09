<script setup lang="ts">
import { ref } from 'vue'
import { Timer, type TimerRootValueChangeEventDetails } from '@hamur/ui-vue/timer'

const log = ref('none')
const onValueChange = (_: unknown, details: TimerRootValueChangeEventDetails) => {
  log.value = details.reason
}
</script>

<template>
  <div class="stack">
    <Timer.Root
      class="timer"
      :duration="120000"
      auto-start
      :announce="[60000]"
      :labels="{ completed: 'You are signed out' }"
      @value-change="onValueChange"
      @complete="log = 'signed out'"
    >
      <Timer.Label class="timer-label">You will be signed out in</Timer.Label>
      <Timer.Value class="timer-value" />
      <div class="timer-controls">
        <Timer.Trigger class="button" action="add">Add 1 minute</Timer.Trigger>
      </div>
    </Timer.Root>
    <p class="muted timer-log">last change {{ log }}</p>
  </div>
</template>
