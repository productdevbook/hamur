import { webIsland } from '../../web-island'
import source from './Input.html?raw'

export default await webIsland(source, { '@hamur/ui-web/input': () => import('@hamur/ui-web/input') })
