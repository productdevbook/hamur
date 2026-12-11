import { webIsland } from '../../web-island'
import source from './MonthCalendar.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/month-calendar': () => import('@hamur/ui-web/month-calendar'),
})
