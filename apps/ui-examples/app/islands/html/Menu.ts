import { webIsland } from '../../web-island'
import source from './Menu.html?raw'

export default await webIsland(source, { '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu') })
