import { webIsland } from '../../web-island'
import source from './Presence.html?raw'

export default webIsland(source, { '@hamur/ui-web/presence': () => import('@hamur/ui-web/presence') })
