import { webIsland } from '../../web-island'
import source from './RollingNumber.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/rolling-number': () => import('@hamur/ui-web/rolling-number'),
})
