import { webIsland } from '../../web-island'
import source from './YearCalendarMultiple.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/year-calendar': () => import('@hamur/ui-web/year-calendar'),
})
