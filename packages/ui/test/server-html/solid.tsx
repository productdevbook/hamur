import { renderToString } from '@solidjs/web'
import { ChartContainer } from '../../solid/chart.tsx'
import { config, data } from './data.ts'

// No child: the Solid chart reads `HTMLElement` for each one, which a server does not have.
export default renderToString(() => (
  <ChartContainer id="server" config={config} data={data} index="month" />
))
