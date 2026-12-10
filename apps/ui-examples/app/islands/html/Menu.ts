import { webIsland } from '../../web-island'
import source from './Menu.html?raw'

export default webIsland(source, { '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu') })
