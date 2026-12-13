import { webIsland } from '../../web-island'
import source from './CalendarHeatmapRange.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/calendar-heatmap': () => import('@hamur/ui-web/calendar-heatmap'),
})
