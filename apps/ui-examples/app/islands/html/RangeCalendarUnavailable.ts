import { webIsland } from '../../web-island'
import source from './RangeCalendarUnavailable.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/range-calendar': () => import('@hamur/ui-web/range-calendar'),
})
