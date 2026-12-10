import { webIsland } from '../../web-island'
import source from './Scheduler.html?raw'

export default webIsland(source, { '@hamur/ui-web/scheduler': () => import('@hamur/ui-web/scheduler') })
