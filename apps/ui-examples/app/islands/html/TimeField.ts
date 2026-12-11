import { webIsland } from '../../web-island'
import source from './TimeField.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/time-field': () => import('@hamur/ui-web/time-field'),
})
