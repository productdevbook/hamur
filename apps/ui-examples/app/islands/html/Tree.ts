import { webIsland } from '../../web-island'
import source from './Tree.html?raw'

export default webIsland(source, { '@hamur/ui-web/tree': () => import('@hamur/ui-web/tree') })
