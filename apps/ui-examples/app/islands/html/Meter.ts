import { webIsland } from '../../web-island'
import source from './Meter.html?raw'

export default webIsland(source, { '@hamur/ui-web/meter': () => import('@hamur/ui-web/meter') })
