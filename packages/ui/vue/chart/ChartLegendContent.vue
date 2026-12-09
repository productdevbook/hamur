<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  chartLegendContentBottomClassName,
  chartLegendContentClassName,
  chartLegendContentTopClassName,
  chartLegendIndicatorClassName,
  chartLegendItemClassName,
} from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import { ChartNodes, nodeOf, useChart, type ChartSeries } from './ChartContainer.vue'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    hideIcon?: boolean
    nameKey?: string
    payload?: Array<ChartSeries & { value: string }>
    verticalAlign?: 'top' | 'bottom'
  }>(),
  { hideIcon: false, nameKey: undefined, payload: undefined, verticalAlign: 'bottom' },
)

const chart = useChart()
</script>

<template>
  <div
    v-if="payload?.length"
    data-slot="chart-legend-content"
    :class="
      cn(
        chartLegendContentClassName,
        verticalAlign === 'top'
          ? chartLegendContentTopClassName
          : chartLegendContentBottomClassName,
        props.class,
      )
    "
  >
    <div v-for="item in payload" :key="item.dataKey" :class="chartLegendItemClassName">
      <component
        :is="chart.config[nameKey ?? item.dataKey]!.icon"
        v-if="chart.config[nameKey ?? item.dataKey]?.icon && !hideIcon"
      />
      <div
        v-else
        data-slot="chart-legend-indicator"
        :class="chartLegendIndicatorClassName"
        :style="{ backgroundColor: item.color }"
      />
      <ChartNodes :nodes="nodeOf(chart.config[nameKey ?? item.dataKey]?.label)" />
    </div>
  </div>
</template>
