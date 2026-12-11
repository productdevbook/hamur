import { webIsland } from '../../web-island'
import source from './Meter.html?raw'

export default await webIsland(source, { '@hamur/ui-web/meter': () => import('@hamur/ui-web/meter') })
