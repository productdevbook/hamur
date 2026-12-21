import { Component } from '@angular/core'
import { ChartContainer, ChartTooltip } from '../../angular/chart/chart.ts'
import { config, data } from './data.ts'

@Component({
  selector: 'app-root',
  imports: [ChartContainer, ChartTooltip],
  template: `<div uiChartContainer id="server" [config]="config" [data]="data" index="month">
    <div uiChartTooltip></div>
  </div>`,
})
export class Root {
  protected readonly config = config
  protected readonly data = data
}
