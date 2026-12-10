import { webIsland } from '../../web-island'
import source from './YearRangeCalendar.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/year-range-calendar': () => import('@hamur/ui-web/year-range-calendar'),
})
