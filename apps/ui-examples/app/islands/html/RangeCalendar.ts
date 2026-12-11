import { webIsland } from '../../web-island'
import source from './RangeCalendar.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/range-calendar': () => import('@hamur/ui-web/range-calendar'),
})
