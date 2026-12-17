<script setup lang="ts">
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
</script>

<template>
  <CalendarHeatmapPrimitive.GridHeader data-slot="calendar-heatmap-grid-header">
    <slot />
  </CalendarHeatmapPrimitive.GridHeader>
</template>
