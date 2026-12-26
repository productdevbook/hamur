<script setup lang="ts">
import { RangeCalendar } from '@hamur/ui/vue/range-calendar'
</script>

<template>
  <RangeCalendar
    :default-value="{ start: '2026-11-10', end: '2026-11-13' }"
    :visible-months="2"
    today="2026-11-07"
    aria-label="Stay"
    class="rounded-lg border"
  />
</template>
