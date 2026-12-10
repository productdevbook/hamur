<script lang="ts">
  import { Line } from '@unovis/ts'
  import { ChartContainer, ChartLegend, ChartTooltip, ChartTooltipContent } from '../../../svelte/chart'
  import { config, data, type Datum } from './ChartBarFixture.svelte'

  let { withLegend = false }: { withLegend?: boolean } = $props()

  // No transitions: jsdom cannot interpolate SVG paths and transforms.
  const line = new Line<Datum>({
    x: (_, i) => i,
    y: (d) => d.desktop,
    color: 'var(--color-desktop)',
    duration: 0,
  })
</script>

{#snippet legend()}
  <ChartLegend />
{/snippet}

<ChartContainer
  config={{ desktop: config.desktop }}
  {data}
  index="month"
  style="width: 400px; height: 240px"
  components={[line]}
  legend={withLegend ? legend : undefined}
>
  <ChartTooltip cursor="line">
    {#snippet content(props)}
      <ChartTooltipContent {...props} indicator="line" />
    {/snippet}
  </ChartTooltip>
</ChartContainer>
