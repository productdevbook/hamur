<script setup lang="ts">
import type { Component, HTMLAttributes, StyleValue, VNode } from 'vue'
import { h } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'
import {
  chartTooltipClassName,
  chartTooltipCursorBandClassName,
  chartTooltipCursorLineClassName,
  chartTooltipPopupClassName,
  chartTooltipPositionerClassName,
  chartTooltipTriggerClassName,
} from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import ChartTooltipContent from './ChartTooltipContent.vue'
import {
  ChartNodes,
  formatValue,
  seriesOf,
  textOf,
  useChart,
  withProps,
  type ChartDatum,
} from './ChartContainer.vue'

// The tooltip, on Base UI's Tooltip: one column per datum over the plot area, a toolbar of buttons
// (Tab reaches it, the arrow keys move between data), each a trigger that opens the tooltip on
// hover and on keyboard focus with every series at that x. Every other attribute goes to the
// toolbar.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** The tooltip's content, given `active`, `payload` and `label` for the datum. */
    content?: VNode | Component
    /** What marks the datum under the pointer or focus: a shaded column, a hairline, or nothing. */
    cursor?: 'band' | 'line' | false
    class?: HTMLAttributes['class']
    style?: StyleValue
    ariaLabel?: string
  }>(),
  { content: undefined, cursor: 'band', style: undefined, ariaLabel: 'Chart data' },
)

const chart = useChart()

function itemsOf(datum: ChartDatum) {
  return seriesOf(chart.config)
    .filter((item) => datum[item.dataKey] !== undefined)
    .map((item) => ({ ...item, value: datum[item.dataKey], payload: datum }))
}

function label(datum: ChartDatum) {
  return [
    formatValue(datum[chart.index]),
    ...itemsOf(datum).map(
      (item) =>
        `${textOf(chart.config[item.dataKey]?.label, item.dataKey)} ${formatValue(item.value)}`,
    ),
  ].join(', ')
}

/** The content for the column of the trigger that opened the tooltip. */
function content(payload: unknown) {
  const position = payload as number | undefined
  const datum = position === undefined ? undefined : chart.data[position]
  if (!datum) return null
  return withProps(props.content ?? h(ChartTooltipContent), {
    active: true,
    payload: itemsOf(datum),
    label: datum[chart.index],
  })
}
</script>

<template>
  <TooltipPrimitive.Root v-slot="{ payload }">
    <ToolbarPrimitive.Root
      data-slot="chart-tooltip"
      :aria-label="ariaLabel"
      :class="cn(chartTooltipClassName, props.class)"
      :style="[
        {
          top: `${chart.margin.top}px`,
          right: `${chart.margin.right}px`,
          bottom: `${chart.margin.bottom}px`,
          left: `${chart.margin.left}px`,
          gridTemplateColumns: `repeat(${chart.data.length}, minmax(0, 1fr))`,
        },
        props.style,
      ]"
      v-bind="$attrs"
    >
      <TooltipPrimitive.Trigger
        v-for="(datum, column) in chart.data"
        :key="column"
        :payload="column"
        :delay="0"
        :close-delay="0"
        :render="h(ToolbarPrimitive.Button)"
        data-slot="chart-tooltip-trigger"
        :aria-label="label(datum)"
        :class="
          cn(
            chartTooltipTriggerClassName,
            cursor === 'band' && chartTooltipCursorBandClassName,
            cursor === 'line' && chartTooltipCursorLineClassName,
          )
        "
      />
    </ToolbarPrimitive.Root>
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        side="top"
        :side-offset="8"
        :class="chartTooltipPositionerClassName"
      >
        <TooltipPrimitive.Popup data-slot="chart-tooltip-popup" :class="chartTooltipPopupClassName">
          <ChartNodes :nodes="content(payload)" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  </TooltipPrimitive.Root>
</template>
