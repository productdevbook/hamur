import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { ChartContainer, ChartTooltip } from '../../vue/chart/index.ts'
import { config, data } from './data.ts'

export default renderToString(
  createSSRApp({
    render: () =>
      h(
        ChartContainer,
        { id: 'server', config, data, index: 'month' },
        { default: () => h(ChartTooltip) },
      ),
  }),
)
