<script setup lang="ts">
import { WeekCalendar as WeekCalendarPrimitive } from '@hamur/ui-vue/week-calendar'
</script>

<template>
  <WeekCalendarPrimitive.GridRow data-slot="week-calendar-grid-row">
    <slot />
  </WeekCalendarPrimitive.GridRow>
</template>
