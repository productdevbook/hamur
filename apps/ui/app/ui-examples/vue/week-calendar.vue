<script setup lang="ts">
import { WeekCalendar } from '@/components/ui/week-calendar'
</script>

<template>
  <WeekCalendar
    aria-label="Reporting week"
    locale="en-US"
    today="2026-11-11"
    default-value="2026-11-11"
    class="rounded-lg border"
  />
</template>
