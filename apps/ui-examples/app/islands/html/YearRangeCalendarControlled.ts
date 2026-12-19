import { webIsland } from '../../web-island'
import source from './YearRangeCalendarControlled.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/year-range-calendar': () => import('@hamur/ui-web/year-range-calendar'),
})
