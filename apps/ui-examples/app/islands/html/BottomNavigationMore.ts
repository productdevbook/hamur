import { webIsland } from '../../web-island'
import source from './BottomNavigationMore.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/bottom-navigation': () => import('@hamur/ui-web/bottom-navigation'),
  '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu'),
})
