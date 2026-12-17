<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapMonthHeaderClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; month: string }>()
</script>

<template>
  <CalendarHeatmapPrimitive.MonthHeader
    :month="props.month"
    data-slot="calendar-heatmap-month-header"
    :class="cn(calendarHeatmapMonthHeaderClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </CalendarHeatmapPrimitive.MonthHeader>
</template>
