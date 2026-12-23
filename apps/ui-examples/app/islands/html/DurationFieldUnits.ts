import { webIsland } from '../../web-island'
import source from './DurationFieldUnits.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/duration-field': () => import('@hamur/ui-web/duration-field'),
})
