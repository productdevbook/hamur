import { webIsland } from '../../web-island'
import source from './Presence.html?raw'

export default await webIsland(source, { '@hamur/ui-web/presence': () => import('@hamur/ui-web/presence') })
