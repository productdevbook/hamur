<script setup lang="ts">
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-vue/calendar-heatmap'
</script>

<template>
  <CalendarHeatmapPrimitive.GridRow data-slot="calendar-heatmap-grid-row">
    <slot />
  </CalendarHeatmapPrimitive.GridRow>
</template>
