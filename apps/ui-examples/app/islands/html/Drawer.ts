import { webIsland } from '../../web-island'
import source from './Drawer.html?raw'

export default webIsland(source, { '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer') })
