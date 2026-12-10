import { Component } from '@angular/core'
import { VisAxisModule, VisGroupedBarModule } from '@unovis/angular'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@hamur/ui/angular/chart/chart'

type Datum = { month: string; desktop: number; mobile: number }

@Component({
  selector: 'ui-chart-demo',
  imports: [
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
    VisAxisModule,
    VisGroupedBarModule,
  ],
  template: `
    <div
      uiChartContainer
      [config]="config"
      [data]="data"
      index="month"
      class="min-h-48 w-full max-w-md"
    >
      <vis-grouped-bar [x]="x" [y]="y" [color]="colors"></vis-grouped-bar>
      <vis-axis type="x" [tickValues]="ticks" [tickFormat]="month"></vis-axis>
      <vis-axis type="y"></vis-axis>
      <div uiChartTooltip><div uiChartTooltipContent indicator="dashed"></div></div>
      <div uiChartLegend><div uiChartLegendContent></div></div>
    </div>
  `,
})
export default class Example {
  readonly config: ChartConfig = {
    desktop: { label: 'Desktop', color: 'var(--chart-1)' },
    mobile: { label: 'Mobile', color: 'var(--chart-2)' },
  }
  readonly data: Datum[] = [
    { month: 'January', desktop: 186, mobile: 80 },
    { month: 'February', desktop: 305, mobile: 200 },
    { month: 'March', desktop: 237, mobile: 120 },
    { month: 'April', desktop: 73, mobile: 190 },
    { month: 'May', desktop: 209, mobile: 130 },
    { month: 'June', desktop: 214, mobile: 140 },
  ]
  readonly x = (_: Datum, i: number) => i
  readonly y = [(d: Datum) => d.desktop, (d: Datum) => d.mobile]
  readonly colors = ['var(--color-desktop)', 'var(--color-mobile)']
  readonly ticks = this.data.map((_, i) => i)
  readonly month = (i: number | Date) => this.data[Number(i)].month.slice(0, 3)
}
