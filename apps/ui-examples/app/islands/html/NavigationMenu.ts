import { webIsland } from '../../web-island'
import source from './NavigationMenu.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/navigation-menu': () => import('@hamur/ui-web/navigation-menu'),
})
