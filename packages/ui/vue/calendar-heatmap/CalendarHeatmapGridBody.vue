<script setup lang="ts">
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
</script>

<template>
  <CalendarHeatmapPrimitive.GridBody data-slot="calendar-heatmap-grid-body">
    <slot />
  </CalendarHeatmapPrimitive.GridBody>
</template>
