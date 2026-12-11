<script setup lang="ts">
import { Timer, TimerLabel, TimerTrigger, TimerValue } from '@hamur/ui/vue/timer'
</script>

<template>
  <Timer :duration="300000">
    <TimerLabel>Time left to answer</TimerLabel>
    <TimerValue />
    <TimerTrigger action="toggle" />
    <TimerTrigger action="reset" />
  </Timer>
</template>
