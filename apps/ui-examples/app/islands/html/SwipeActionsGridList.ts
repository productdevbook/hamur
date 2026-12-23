import { webIsland } from '../../web-island'
import source from './SwipeActionsGridList.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/swipe-actions': () => import('@hamur/ui-web/swipe-actions'),
  '@hamur/ui-web/grid-list': () => import('@hamur/ui-web/grid-list'),
})
