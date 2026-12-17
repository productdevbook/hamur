<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapCornerCellClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.CornerCell
    data-slot="calendar-heatmap-corner-cell"
    :class="cn(calendarHeatmapCornerCellClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.CornerCell>
</template>
