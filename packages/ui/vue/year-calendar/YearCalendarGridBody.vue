<script setup lang="ts">
import { YearCalendar as YearCalendarPrimitive } from '@hamur/ui-vue/year-calendar'
</script>

<template>
  <YearCalendarPrimitive.GridBody data-slot="year-calendar-grid-body">
    <slot />
  </YearCalendarPrimitive.GridBody>
</template>
