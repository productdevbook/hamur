<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapCaptionClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.Caption
    data-slot="calendar-heatmap-caption"
    :class="cn(calendarHeatmapCaptionClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.Caption>
</template>
