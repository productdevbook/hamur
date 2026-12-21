import { Component } from '@angular/core'
import { Axis, GroupedBar } from '@unovis/ts'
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
  ],
  template: `
    <div
      uiChartContainer
      [config]="config"
      [data]="data"
      index="month"
      [components]="marks"
      [xAxis]="xAxis"
      [yAxis]="yAxis"
      class="min-h-48 w-full max-w-md"
    >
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
  readonly marks = [
    new GroupedBar<Datum>({
      x: (_, i) => i,
      y: [(d) => d.desktop, (d) => d.mobile],
      color: ['var(--color-desktop)', 'var(--color-mobile)'],
    }),
  ]
  readonly xAxis = new Axis<Datum>({
    type: 'x',
    tickValues: this.data.map((_, i) => i),
    tickFormat: (i) => this.data[Number(i)].month.slice(0, 3),
  })
  readonly yAxis = new Axis<Datum>({ type: 'y' })
}
