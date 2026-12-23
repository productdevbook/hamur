import { webIsland } from '../../web-island'
import source from './LogGroups.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible'),
  '@hamur/ui-web/log': () => import('@hamur/ui-web/log'),
})
