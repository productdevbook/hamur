<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapViewportClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.Viewport
    data-slot="calendar-heatmap-viewport"
    :class="cn(calendarHeatmapViewportClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.Viewport>
</template>
