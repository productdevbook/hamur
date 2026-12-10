import { webIsland } from '../../web-island'
import source from './Input.html?raw'

export default webIsland(source, { '@hamur/ui-web/input': () => import('@hamur/ui-web/input') })
