<script setup lang="ts">
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
</script>

<template>
  <WeekCalendarPrimitive.GridBody data-slot="week-calendar-grid-body">
    <slot />
  </WeekCalendarPrimitive.GridBody>
</template>
