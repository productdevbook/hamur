<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapLegendItemClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; level: number }>()
</script>

<template>
  <CalendarHeatmapPrimitive.LegendItem
    :level="props.level"
    data-slot="calendar-heatmap-legend-item"
    :class="cn(calendarHeatmapLegendItemClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </CalendarHeatmapPrimitive.LegendItem>
</template>
