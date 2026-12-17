<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapLegendClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.Legend
    data-slot="calendar-heatmap-legend"
    :class="cn(calendarHeatmapLegendClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.Legend>
</template>
