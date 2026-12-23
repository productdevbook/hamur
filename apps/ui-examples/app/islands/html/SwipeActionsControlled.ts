import { webIsland } from '../../web-island'
import source from './SwipeActionsControlled.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/swipe-actions': () => import('@hamur/ui-web/swipe-actions'),
})
