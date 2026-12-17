<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
import { calendarHeatmapClassName } from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CalendarHeatmapPrimitive.Root
    data-slot="calendar-heatmap"
    :class="cn(calendarHeatmapClassName, props.class)"
  >
    <slot />
  </CalendarHeatmapPrimitive.Root>
</template>
