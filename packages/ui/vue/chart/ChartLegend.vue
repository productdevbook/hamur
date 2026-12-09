<script setup lang="ts">
import type { Component, VNode } from 'vue'
import { h } from 'vue'
import ChartLegendContent from './ChartLegendContent.vue'
import { ChartNodes, seriesOf, useChart, withProps } from './ChartContainer.vue'

// The legend, below the plot (or above it, with `vertical-align="top"`); for one series there is
// none, the chart's title names it.
const props = withDefaults(
  defineProps<{
    /** The legend's content, given `payload` (one item per series) and `verticalAlign`. */
    content?: VNode | Component
    verticalAlign?: 'top' | 'bottom'
  }>(),
  { content: undefined, verticalAlign: 'bottom' },
)

const chart = useChart()

function legend() {
  const series = seriesOf(chart.config)
  if (series.length < 2) {
    return null
  }
  const content = props.content ?? h(ChartLegendContent)
  const own = 'props' in content ? (content.props as Record<string, unknown> | null) : null
  return withProps(content, {
    payload: series.map((item) => ({ ...item, value: item.dataKey })),
    verticalAlign: own?.verticalAlign ?? own?.['vertical-align'] ?? props.verticalAlign,
  })
}
</script>

<template>
  <ChartNodes :nodes="legend()" />
</template>
