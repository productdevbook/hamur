<script lang="ts" module>
  import { Axis, GroupedBar } from '@unovis/ts'

  export type Datum = { month: string; desktop: number; mobile: number }

  export const data: Datum[] = [
    { month: 'January', desktop: 186, mobile: 80 },
    { month: 'February', desktop: 305, mobile: 200 },
    { month: 'March', desktop: 237, mobile: 120 },
    { month: 'April', desktop: 73, mobile: 190 },
  ]

  export const config = {
    desktop: { label: 'Desktop', color: 'var(--chart-1)' },
    mobile: { label: 'Mobile', color: 'var(--chart-2)' },
  } satisfies ChartConfig

  const x = (_: Datum, i: number) => i
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ChartContainer, ChartTooltip, type ChartConfig } from '../../../svelte/chart'

  let {
    config: chartConfig = config,
    legend,
    axis = false,
  }: { config?: ChartConfig; legend?: Snippet; axis?: boolean } = $props()

  const bars = new GroupedBar<Datum>({
    x,
    // No transitions: jsdom cannot interpolate SVG transforms.
    duration: 0,
    y: [(d) => d.desktop, (d) => d.mobile],
    color: ['var(--color-desktop)', 'var(--color-mobile)'],
  })
  const xAxis = new Axis<Datum>({
    type: 'x',
    tickValues: data.map((_, i) => i),
    tickFormat: (i) => data[Number(i)].month,
  })
</script>

<ChartContainer
  config={chartConfig}
  {data}
  index="month"
  style="width: 400px; height: 240px"
  components={[bars]}
  xAxis={axis ? xAxis : undefined}
  {legend}
>
  <ChartTooltip />
</ChartContainer>
