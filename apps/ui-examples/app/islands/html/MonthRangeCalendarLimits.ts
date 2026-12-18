import { webIsland } from '../../web-island'
import source from './MonthRangeCalendarLimits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/month-range-calendar': () => import('@hamur/ui-web/month-range-calendar'),
})
