<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapActiveDayClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.ActiveDay
    data-slot="calendar-heatmap-active-day"
    :class="cn(calendarHeatmapActiveDayClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </CalendarHeatmapPrimitive.ActiveDay>
</template>
