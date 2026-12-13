import { webIsland } from '../../web-island'
import source from './SidebarRight.html?raw'

export default await webIsland(source, { '@hamur/ui-web/sidebar': () => import('@hamur/ui-web/sidebar') })
