import { webIsland } from '../../web-island'
import source from './GridList.html?raw'

export default await webIsland(source, { '@hamur/ui-web/grid-list': () => import('@hamur/ui-web/grid-list') })
