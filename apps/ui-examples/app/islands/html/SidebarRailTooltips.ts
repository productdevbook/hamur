import { webIsland } from '../../web-island'
import source from './SidebarRailTooltips.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/sidebar': () => import('@hamur/ui-web/sidebar'),
  '@hamur/ui-web/tooltip': () => import('@hamur/ui-web/tooltip'),
})
