import { webIsland } from '../../web-island'
import source from './WeekCalendar.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/week-calendar': () => import('@hamur/ui-web/week-calendar'),
})
