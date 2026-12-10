<script setup lang="ts">
import { MonthCalendar } from '@/components/ui/month-calendar'
</script>

<template>
  <MonthCalendar
    aria-label="Billing month"
    today="2026-11-07"
    locale="en-US"
    class="rounded-lg border"
  />
</template>
