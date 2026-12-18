import { webIsland } from '../../web-island'
import source from './DateTimeField24hSeconds.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/date-time-field': () => import('@hamur/ui-web/date-time-field'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
