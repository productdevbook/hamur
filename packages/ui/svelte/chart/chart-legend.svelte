<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte'
  import { seriesOf, useChart } from './chart-container.svelte'
  import ChartLegendContent from './chart-legend-content.svelte'

  // The legend, below the plot (or above it, with `verticalAlign="top"`); for one series there is
  // none, the chart's title names it. Give it to `ChartContainer`'s `legend` snippet.
  let {
    content,
    verticalAlign = 'bottom',
  }: {
    /** The legend's content, given `payload` (one item per series) and `verticalAlign`. */
    content?: Snippet<[Pick<ComponentProps<typeof ChartLegendContent>, 'payload' | 'verticalAlign'>]>
    verticalAlign?: 'top' | 'bottom'
  } = $props()

  const chart = useChart()
  const series = $derived(seriesOf(chart.config))
</script>

{#if series.length >= 2}
  {@const props = {
    payload: series.map((item) => ({ ...item, value: item.dataKey })),
    verticalAlign,
  }}
  {#if content}
    {@render content(props)}
  {:else}
    <ChartLegendContent {...props} />
  {/if}
{/if}
