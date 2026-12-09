import { VisAxis, VisGroupedBar } from '@unovis/react'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

type Datum = { month: string; desktop: number; mobile: number }

const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
  { month: 'March', desktop: 237, mobile: 120 },
  { month: 'April', desktop: 73, mobile: 190 },
  { month: 'May', desktop: 209, mobile: 130 },
  { month: 'June', desktop: 214, mobile: 140 },
]

const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
} satisfies ChartConfig

export default function ChartDemo() {
  return (
    <ChartContainer config={config} data={data} index="month" className="min-h-48 w-full max-w-md">
      <VisGroupedBar
        x={(_: Datum, i: number) => i}
        y={[(d: Datum) => d.desktop, (d: Datum) => d.mobile]}
        color={['var(--color-desktop)', 'var(--color-mobile)']}
      />
      <VisAxis
        type="x"
        tickValues={data.map((_, i) => i)}
        tickFormat={(i: number | Date) => data[Number(i)].month.slice(0, 3)}
      />
      <VisAxis type="y" />
      <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
      <ChartLegend content={<ChartLegendContent />} />
    </ChartContainer>
  )
}
