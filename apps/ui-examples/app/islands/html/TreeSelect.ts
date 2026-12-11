import { webIsland } from '../../web-island'
import source from './TreeSelect.html?raw'

export default await webIsland(source, { '@hamur/ui-web/tree-select': () => import('@hamur/ui-web/tree-select') })
