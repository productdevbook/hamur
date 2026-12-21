import { renderToString } from 'react-dom/server'
import { ChartContainer, ChartTooltip } from '../../react/chart.tsx'
import { config, data } from './data.ts'

export default renderToString(
  <ChartContainer id="server" config={config} data={data} index="month">
    <ChartTooltip />
  </ChartContainer>,
)
