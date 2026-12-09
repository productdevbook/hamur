<script setup lang="ts">
import { YearRangeCalendar } from '@/components/ui/year-range-calendar'
</script>

<template>
  <YearRangeCalendar
    aria-label="Seasons"
    today="2026-11-07"
    locale="en-US"
    :default-value="{ start: '2022', end: '2025' }"
    class="rounded-lg border"
  />
</template>
