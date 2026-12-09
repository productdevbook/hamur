<script lang="ts" module>
  import { Axis, GroupedBar } from '@unovis/ts'

  type Datum = { month: string; desktop: number; mobile: number }

  const data: Datum[] = [
    { month: 'January', desktop: 186, mobile: 80 },
    { month: 'February', desktop: 305, mobile: 200 },
    { month: 'March', desktop: 237, mobile: 120 },
    { month: 'April', desktop: 73, mobile: 190 },
    { month: 'May', desktop: 209, mobile: 130 },
    { month: 'June', desktop: 214, mobile: 140 },
  ]
</script>

<script lang="ts">
  import {
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
  } from '#lib/components/ui/chart/index.js'

  const config = {
    desktop: { label: 'Desktop', color: 'var(--chart-1)' },
    mobile: { label: 'Mobile', color: 'var(--chart-2)' },
  } satisfies ChartConfig

  // React's `Vis…` children are Unovis's own components, given to the container.
  const bars = new GroupedBar<Datum>({
    x: (_, i) => i,
    y: [(d) => d.desktop, (d) => d.mobile],
    color: ['var(--color-desktop)', 'var(--color-mobile)'],
  })
  const xAxis = new Axis<Datum>({
    type: 'x',
    tickValues: data.map((_, i) => i),
    tickFormat: (i) => data[Number(i)].month.slice(0, 3),
  })
  const yAxis = new Axis<Datum>({ type: 'y' })
</script>

{#snippet legend()}
  <ChartLegend>
    {#snippet content(props)}
      <ChartLegendContent {...props} />
    {/snippet}
  </ChartLegend>
{/snippet}

<ChartContainer
  {config}
  {data}
  index="month"
  class="min-h-48 w-full max-w-md"
  components={[bars]}
  {xAxis}
  {yAxis}
  {legend}
>
  <ChartTooltip>
    {#snippet content(props)}
      <ChartTooltipContent {...props} indicator="dashed" />
    {/snippet}
  </ChartTooltip>
</ChartContainer>
