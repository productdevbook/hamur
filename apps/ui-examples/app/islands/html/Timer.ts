import { webIsland } from '../../web-island'
import source from './Timer.html?raw'

export default await webIsland(source, { '@hamur/ui-web/timer': () => import('@hamur/ui-web/timer') })
