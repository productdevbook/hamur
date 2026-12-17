<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapCellClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; date: string }>()
</script>

<template>
  <CalendarHeatmapPrimitive.Cell
    :date="props.date"
    data-slot="calendar-heatmap-cell"
    :class="cn(calendarHeatmapCellClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.Cell>
</template>
