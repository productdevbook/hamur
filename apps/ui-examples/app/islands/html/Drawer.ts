import { webIsland } from '../../web-island'
import source from './Drawer.html?raw'

export default await webIsland(source, { '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer') })
