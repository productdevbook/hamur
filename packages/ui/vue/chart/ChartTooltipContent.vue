<script setup lang="ts">
import type { HTMLAttributes, VNodeChild } from 'vue'
import {
  chartTooltipContentClassName,
  chartTooltipIndicatorClassName,
  chartTooltipIndicatorDashedClassName,
  chartTooltipIndicatorDotClassName,
  chartTooltipIndicatorLineClassName,
  chartTooltipIndicatorNestedDashedClassName,
  chartTooltipItemClassName,
  chartTooltipItemDotClassName,
  chartTooltipLabelClassName,
  chartTooltipListClassName,
  chartTooltipNameClassName,
  chartTooltipValueClassName,
  chartTooltipValueRowClassName,
  chartTooltipValueRowFlatClassName,
  chartTooltipValueRowNestedClassName,
} from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import {
  ChartNodes,
  formatValue,
  nodeOf,
  useChart,
  type ChartDatum,
  type ChartSeries,
} from './ChartContainer.vue'

type ChartTooltipItem = ChartSeries & { value: unknown; payload: ChartDatum }

const props = withDefaults(
  defineProps<{
    active?: boolean
    payload?: ChartTooltipItem[]
    label?: unknown
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: 'line' | 'dot' | 'dashed'
    labelFormatter?: (label: VNodeChild, payload: ChartTooltipItem[]) => VNodeChild
    labelClassName?: string
    formatter?: (
      value: unknown,
      name: string,
      item: ChartTooltipItem,
      index: number,
      payload: ChartDatum,
    ) => VNodeChild
    color?: string
    nameKey?: string
    labelKey?: string
    class?: HTMLAttributes['class']
  }>(),
  {
    active: false,
    payload: undefined,
    label: undefined,
    hideLabel: false,
    hideIndicator: false,
    indicator: 'dot',
    labelFormatter: undefined,
    labelClassName: undefined,
    formatter: undefined,
    color: undefined,
    nameKey: undefined,
    labelKey: undefined,
  },
)

const chart = useChart()

/** The label: the datum's category (or `labelKey`'s value), through the config and the formatter. */
function tooltipLabel(payload: ChartTooltipItem[]): VNodeChild {
  const [first] = payload
  const labelValue = props.labelKey ? first.payload[props.labelKey] : props.label
  const value =
    typeof labelValue === 'string'
      ? nodeOf(chart.config[labelValue]?.label ?? labelValue)
      : labelValue == null
        ? null
        : formatValue(labelValue)
  if (props.hideLabel || (!value && !props.labelFormatter)) return null
  return props.labelFormatter ? props.labelFormatter(value, payload) : value
}

function nest(payload: ChartTooltipItem[]) {
  return payload.length === 1 && props.indicator !== 'dot'
}

function itemConfig(item: ChartTooltipItem) {
  const key = props.nameKey ? String(item.payload[props.nameKey] ?? item.dataKey) : item.dataKey
  return chart.config[key] ?? chart.config[item.dataKey]
}
</script>

<template>
  <div
    v-if="active && payload?.length"
    data-slot="chart-tooltip-content"
    :class="cn(chartTooltipContentClassName, props.class)"
  >
    <div
      v-if="!nest(payload) && tooltipLabel(payload) != null"
      :class="cn(chartTooltipLabelClassName, labelClassName)"
    >
      <ChartNodes :nodes="tooltipLabel(payload)" />
    </div>
    <div :class="chartTooltipListClassName">
      <div
        v-for="(item, position) in payload"
        :key="item.dataKey"
        :class="cn(chartTooltipItemClassName, indicator === 'dot' && chartTooltipItemDotClassName)"
      >
        <ChartNodes
          v-if="formatter && item.value !== undefined"
          :nodes="formatter(item.value, item.name, item, position, item.payload)"
        />
        <template v-else>
          <component :is="itemConfig(item)!.icon" v-if="itemConfig(item)?.icon" />
          <div
            v-else-if="!hideIndicator"
            data-slot="chart-tooltip-indicator"
            :class="
              cn(
                chartTooltipIndicatorClassName,
                indicator === 'dot' && chartTooltipIndicatorDotClassName,
                indicator === 'line' && chartTooltipIndicatorLineClassName,
                indicator === 'dashed' && chartTooltipIndicatorDashedClassName,
                nest(payload) &&
                  indicator === 'dashed' &&
                  chartTooltipIndicatorNestedDashedClassName,
              )
            "
            :style="{ '--color-bg': color ?? item.color, '--color-border': color ?? item.color }"
          />
          <div
            :class="
              cn(
                chartTooltipValueRowClassName,
                nest(payload)
                  ? chartTooltipValueRowNestedClassName
                  : chartTooltipValueRowFlatClassName,
              )
            "
          >
            <div :class="chartTooltipListClassName">
              <div
                v-if="nest(payload) && tooltipLabel(payload) != null"
                :class="cn(chartTooltipLabelClassName, labelClassName)"
              >
                <ChartNodes :nodes="tooltipLabel(payload)" />
              </div>
              <span :class="chartTooltipNameClassName"
                ><ChartNodes :nodes="nodeOf(itemConfig(item)?.label ?? item.name)"
              /></span>
            </div>
            <span v-if="item.value != null" :class="chartTooltipValueClassName">{{
              formatValue(item.value)
            }}</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
