import { webIsland } from '../../web-island'
import source from './Composite.html?raw'

export default await webIsland(source, { '@hamur/ui-web/composite': () => import('@hamur/ui-web/composite') })
