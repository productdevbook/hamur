import { webIsland } from '../../web-island'
import source from './MonthRangeCalendar.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/month-range-calendar': () => import('@hamur/ui-web/month-range-calendar'),
})
