import { webIsland } from '../../web-island'
import source from './Toggle.html?raw'

export default webIsland(source, { '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle') })
