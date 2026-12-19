import { webIsland } from '../../web-island'
import source from './BottomNavigationRouter.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/bottom-navigation': () => import('@hamur/ui-web/bottom-navigation'),
})
