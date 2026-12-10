<script setup lang="ts">
import { MonthRangeCalendar } from '@/components/ui/month-range-calendar'
</script>

<template>
  <MonthRangeCalendar
    aria-label="Reporting period"
    today="2026-11-07"
    locale="en-US"
    :default-value="{ start: '2026-04', end: '2026-06' }"
    class="rounded-lg border"
  />
</template>
