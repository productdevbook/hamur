<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapWeekdayHeaderClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; weekday: number }>()
</script>

<template>
  <CalendarHeatmapPrimitive.WeekdayHeader
    :weekday="props.weekday"
    data-slot="calendar-heatmap-weekday-header"
    :class="cn(calendarHeatmapWeekdayHeaderClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </CalendarHeatmapPrimitive.WeekdayHeader>
</template>
