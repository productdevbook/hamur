import { webIsland } from '../../web-island'
import source from './MeterGroup.html?raw'

export default webIsland(source, { '@hamur/ui-web/meter-group': () => import('@hamur/ui-web/meter-group') })
