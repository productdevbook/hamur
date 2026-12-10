<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import {
    chartLegendContentBottomClassName,
    chartLegendContentClassName,
    chartLegendContentTopClassName,
    chartLegendIndicatorClassName,
    chartLegendItemClassName,
  } from '../../styles/chart.ts'
  import { cn } from '../../styles/utils.ts'
  import { useChart, type ChartLegendItem } from './chart-container.svelte'

  let {
    ref = $bindable(null),
    class: className,
    hideIcon = false,
    payload,
    verticalAlign = 'bottom',
    nameKey,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    hideIcon?: boolean
    nameKey?: string
    payload?: ChartLegendItem[]
    verticalAlign?: 'top' | 'bottom'
  } = $props()

  const chart = useChart()
</script>

{#if payload?.length}
  <div
    bind:this={ref}
    data-slot="chart-legend-content"
    class={cn(
      chartLegendContentClassName,
      verticalAlign === 'top' ? chartLegendContentTopClassName : chartLegendContentBottomClassName,
      className,
    )}
    {...restProps}
  >
    {#each payload as item (item.dataKey)}
      {@const itemConfig = chart.config[nameKey ?? item.dataKey]}
      <div class={chartLegendItemClassName}>
        {#if itemConfig?.icon && !hideIcon}
          <itemConfig.icon />
        {:else}
          <div
            data-slot="chart-legend-indicator"
            class={chartLegendIndicatorClassName}
            style:background-color={item.color}
          ></div>
        {/if}{itemConfig?.label}
      </div>
    {/each}
  </div>
{/if}
