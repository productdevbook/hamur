<script setup lang="ts">
import { MonthCalendar as MonthCalendarPrimitive } from '@hamur/ui-vue/month-calendar'
</script>

<template>
  <MonthCalendarPrimitive.GridBody data-slot="month-calendar-grid-body">
    <slot />
  </MonthCalendarPrimitive.GridBody>
</template>
