import { webIsland } from '../../web-island'
import source from './CollapsibleControlled.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible'),
})
