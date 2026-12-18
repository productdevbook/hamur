import { webIsland } from '../../web-island'
import source from './CollapsibleHiddenUntilFound.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible'),
})
