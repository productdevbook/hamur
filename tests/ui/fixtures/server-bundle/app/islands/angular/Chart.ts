import { Component } from '@angular/core'
import { GroupedBar } from '@unovis/ts'
import { ChartContainer, type ChartConfig } from '@hamur/ui/angular/chart/chart'

type Datum = { month: string; desktop: number }

@Component({
  selector: 'server-bundle-chart',
  imports: [ChartContainer],
  template: `
    <p>marker-only-angular</p>
    <div uiChartContainer [config]="config" [data]="data" index="month" [components]="marks"></div>
  `,
})
export default class Chart {
  readonly config: ChartConfig = { desktop: { label: 'Desktop', color: '#2563eb' } }
  readonly data: Datum[] = [{ month: 'January', desktop: 186 }]
  readonly marks = [new GroupedBar<Datum>({ x: (_, i) => i, y: (d) => d.desktop })]
}
