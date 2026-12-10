import { webIsland } from '../../web-island'
import source from './OverflowList.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/overflow-list': () => import('@hamur/ui-web/overflow-list'),
})
