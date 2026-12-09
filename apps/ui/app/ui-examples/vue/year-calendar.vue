<script setup lang="ts">
import { YearCalendar } from '@/components/ui/year-calendar'
</script>

<template>
  <YearCalendar
    aria-label="Graduation year"
    today="2026-11-07"
    locale="en-US"
    class="rounded-lg border"
  />
</template>
