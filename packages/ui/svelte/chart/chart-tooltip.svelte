<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Toolbar as ToolbarPrimitive, type ToolbarRootProps } from '@hamur/ui-svelte/toolbar'
  import { Tooltip as TooltipPrimitive } from '@hamur/ui-svelte/tooltip'
  import {
    chartTooltipClassName,
    chartTooltipCursorBandClassName,
    chartTooltipCursorLineClassName,
    chartTooltipPopupClassName,
    chartTooltipPositionerClassName,
    chartTooltipTriggerClassName,
  } from '../../styles/chart.ts'
  import { cn } from '../../styles/utils.ts'
  import {
    formatValue,
    seriesOf,
    useChart,
    type ChartDatum,
    type ChartTooltipItem,
  } from './chart-container.svelte'
  import ChartTooltipContent from './chart-tooltip-content.svelte'

  // The tooltip, on Base UI's Tooltip: one column per datum over the plot area, a toolbar of
  // buttons (Tab reaches it, the arrow keys move between data), each a trigger that opens the
  // tooltip on hover and on keyboard focus with every series at that x.
  let {
    content,
    cursor = 'band',
    class: className,
    style,
    'aria-label': ariaLabel = 'Chart data',
    ...restProps
  }: Omit<ToolbarRootProps, 'class' | 'style'> & {
    class?: ClassValue
    /** The tooltip's content, given `active`, `payload` and `label` for the datum. */
    content?: Snippet<[Pick<ComponentProps<typeof ChartTooltipContent>, 'active' | 'payload' | 'label'>]>
    /** What marks the datum under the pointer or focus: a shaded column, a hairline, or nothing. */
    cursor?: 'band' | 'line' | false
    style?: string
    'aria-label'?: string
  } = $props()

  const chart = useChart()

  function itemsOf(datum: ChartDatum): ChartTooltipItem[] {
    return seriesOf(chart.config)
      .filter((item) => datum[item.dataKey] !== undefined)
      .map((item) => ({ ...item, value: datum[item.dataKey], payload: datum }))
  }

  function labelOf(datum: ChartDatum) {
    return [
      formatValue(datum[chart.index]),
      ...itemsOf(datum).map(
        (item) =>
          `${chart.config[item.dataKey]?.label ?? item.dataKey} ${formatValue(item.value)}`,
      ),
    ].join(', ')
  }
</script>

<TooltipPrimitive.Root>
  {#snippet children({ payload })}
    <!-- The column of the trigger that opened the tooltip. -->
    {@const position = payload as number | undefined}
    {@const margin = chart.margin}
    <ToolbarPrimitive.Root
      data-slot="chart-tooltip"
      aria-label={ariaLabel}
      class={cn(chartTooltipClassName, className)}
      style={`top: ${margin.top}px; right: ${margin.right}px; bottom: ${margin.bottom}px; left: ${margin.left}px; grid-template-columns: repeat(${chart.data.length}, minmax(0, 1fr));${style ? ` ${style}` : ''}`}
      {...restProps}
    >
      {#each chart.data as datum, column (column)}
        <TooltipPrimitive.Trigger
          payload={column}
          delay={0}
          closeDelay={0}
          data-slot="chart-tooltip-trigger"
          aria-label={labelOf(datum)}
          class={cn(
            chartTooltipTriggerClassName,
            cursor === 'band' && chartTooltipCursorBandClassName,
            cursor === 'line' && chartTooltipCursorLineClassName,
          )}
        >
          {#snippet render(props)}
            <ToolbarPrimitive.Button {...props} />
          {/snippet}
        </TooltipPrimitive.Trigger>
      {/each}
    </ToolbarPrimitive.Root>
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        side="top"
        sideOffset={8}
        class={chartTooltipPositionerClassName}
      >
        <TooltipPrimitive.Popup data-slot="chart-tooltip-popup" class={chartTooltipPopupClassName}>
          {#if position !== undefined && chart.data[position]}
            {@const props = {
              active: true,
              payload: itemsOf(chart.data[position]),
              label: chart.data[position][chart.index],
            }}
            {#if content}
              {@render content(props)}
            {:else}
              <ChartTooltipContent {...props} />
            {/if}
          {/if}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  {/snippet}
</TooltipPrimitive.Root>
