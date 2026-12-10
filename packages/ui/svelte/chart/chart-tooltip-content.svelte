<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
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
    formatValue,
    useChart,
    type ChartDatum,
    type ChartTooltipItem,
  } from './chart-container.svelte'

  let {
    ref = $bindable(null),
    active,
    payload,
    class: className,
    indicator = 'dot',
    hideLabel = false,
    hideIndicator = false,
    label,
    labelFormatter,
    labelClassName,
    formatter,
    color,
    nameKey,
    labelKey,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    active?: boolean
    payload?: ChartTooltipItem[]
    label?: unknown
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: 'line' | 'dot' | 'dashed'
    /** The label's text, given the label and the payload. */
    labelFormatter?: (label: string | null, payload: ChartTooltipItem[]) => string
    labelClassName?: string
    /** One item's markup in place of the indicator, name and value. */
    formatter?: Snippet<
      [
        {
          value: unknown
          name: string
          item: ChartTooltipItem
          index: number
          payload: ChartDatum
        },
      ]
    >
    color?: string
    nameKey?: string
    labelKey?: string
  } = $props()

  const chart = useChart()

  const labelValue = $derived(payload?.length && labelKey ? payload[0].payload[labelKey] : label)
  const value = $derived(
    typeof labelValue === 'string'
      ? (chart.config[labelValue]?.label ?? labelValue)
      : labelValue == null
        ? null
        : formatValue(labelValue),
  )
  const showLabel = $derived(!hideLabel && Boolean(value || labelFormatter))
  const nestLabel = $derived(payload?.length === 1 && indicator !== 'dot')
</script>

{#snippet tooltipLabel()}
  {#if showLabel}
    <div class={cn(chartTooltipLabelClassName, labelClassName)}>
      {labelFormatter ? labelFormatter(value, payload ?? []) : value}
    </div>
  {/if}
{/snippet}

{#if active && payload?.length}
  <div
    bind:this={ref}
    data-slot="chart-tooltip-content"
    class={cn(chartTooltipContentClassName, className)}
    {...restProps}
  >
    {#if !nestLabel}{@render tooltipLabel()}{/if}
    <div class={chartTooltipListClassName}>
      {#each payload as item, position (item.dataKey)}
        {@const key = nameKey ? String(item.payload[nameKey] ?? item.dataKey) : item.dataKey}
        {@const itemConfig = chart.config[key] ?? chart.config[item.dataKey]}
        {@const indicatorColor = color ?? item.color}
        <div
          class={cn(chartTooltipItemClassName, indicator === 'dot' && chartTooltipItemDotClassName)}
        >
          {#if formatter && item.value !== undefined}
            {@render formatter({
              value: item.value,
              name: item.name,
              item,
              index: position,
              payload: item.payload,
            })}
          {:else}
            {#if itemConfig?.icon}
              <itemConfig.icon />
            {:else if !hideIndicator}
              <div
                data-slot="chart-tooltip-indicator"
                class={cn(
                  chartTooltipIndicatorClassName,
                  indicator === 'dot' && chartTooltipIndicatorDotClassName,
                  indicator === 'line' && chartTooltipIndicatorLineClassName,
                  indicator === 'dashed' && chartTooltipIndicatorDashedClassName,
                  nestLabel && indicator === 'dashed' && chartTooltipIndicatorNestedDashedClassName,
                )}
                style:--color-bg={indicatorColor}
                style:--color-border={indicatorColor}
              ></div>
            {/if}
            <div
              class={cn(
                chartTooltipValueRowClassName,
                nestLabel ? chartTooltipValueRowNestedClassName : chartTooltipValueRowFlatClassName,
              )}
            >
              <div class={chartTooltipListClassName}>
                {#if nestLabel}{@render tooltipLabel()}{/if}
                <span class={chartTooltipNameClassName}>{itemConfig?.label ?? item.name}</span>
              </div>
              {#if item.value != null}
                <span class={chartTooltipValueClassName}>{formatValue(item.value)}</span>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </div>
{/if}
