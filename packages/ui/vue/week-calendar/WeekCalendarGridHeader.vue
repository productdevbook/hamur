<script setup lang="ts">
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
</script>

<template>
  <WeekCalendarPrimitive.GridHeader data-slot="week-calendar-grid-header">
    <slot />
  </WeekCalendarPrimitive.GridHeader>
</template>
