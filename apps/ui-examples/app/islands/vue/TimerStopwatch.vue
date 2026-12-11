<script setup lang="ts">
import { ref } from 'vue'
import { Timer, type TimerRootActions } from '@hamur/ui-vue/timer'

const actions: { current: TimerRootActions | null } = { current: null }
const laps = ref<number[]>([])
const lap = () => {
  const time = actions.current?.getTime()
  if (time) laps.value = [...laps.value, time.total]
}
const onValueChange = (value: { elapsed: number; startedAt: number | null }) => {
  if (value.elapsed === 0 && value.startedAt === null) laps.value = []
}
</script>

<template>
  <div class="stack">
    <Timer.Root
      class="timer"
      mode="stopwatch"
      :interval="10"
      largest-unit="minutes"
      :actions-ref="actions"
      @value-change="onValueChange"
    >
      <Timer.Label class="timer-label">Stopwatch</Timer.Label>
      <Timer.Value class="timer-value">
        <Timer.Segment unit="minutes" />
        <Timer.Separator />
        <Timer.Segment unit="seconds" />
        <Timer.Separator>.</Timer.Separator>
        <Timer.Segment class="timer-fraction" unit="milliseconds" />
      </Timer.Value>
      <div class="timer-controls">
        <Timer.Trigger class="button button-square timer-toggle" action="toggle">
          <svg class="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
          <svg class="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
            <rect width="4" height="16" x="14" y="4" rx="1" />
            <rect width="4" height="16" x="6" y="4" rx="1" />
          </svg>
        </Timer.Trigger>
        <button type="button" class="button" @click="lap">Lap</button>
        <Timer.Trigger class="button" action="reset">Reset</Timer.Trigger>
      </div>
    </Timer.Root>
    <ol class="timer-laps">
      <li v-for="(total, index) in laps" :key="index">
        Lap {{ index + 1 }} · {{ (total / 1000).toFixed(2) }} s
      </li>
    </ol>
  </div>
</template>
