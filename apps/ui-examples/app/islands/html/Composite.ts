import { webIsland } from '../../web-island'
import source from './Composite.html?raw'

export default webIsland(source, { '@hamur/ui-web/composite': () => import('@hamur/ui-web/composite') })
