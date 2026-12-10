import { webIsland } from '../../web-island'
import source from './Switch.html?raw'

export default webIsland(source, { '@hamur/ui-web/switch': () => import('@hamur/ui-web/switch') })
