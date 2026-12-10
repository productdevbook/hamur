import { webIsland } from '../../web-island'
import source from './GridList.html?raw'

export default webIsland(source, { '@hamur/ui-web/grid-list': () => import('@hamur/ui-web/grid-list') })
