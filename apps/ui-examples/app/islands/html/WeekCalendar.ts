import { webIsland } from '../../web-island'
import source from './WeekCalendar.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/week-calendar': () => import('@hamur/ui-web/week-calendar'),
})
