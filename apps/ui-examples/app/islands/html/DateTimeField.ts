import { webIsland } from '../../web-island'
import source from './DateTimeField.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/date-time-field': () => import('@hamur/ui-web/date-time-field'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
})
