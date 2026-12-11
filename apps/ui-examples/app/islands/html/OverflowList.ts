import { webIsland } from '../../web-island'
import source from './OverflowList.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu'),
  '@hamur/ui-web/overflow-list': () => import('@hamur/ui-web/overflow-list'),
})
