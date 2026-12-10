import { webIsland } from '../../web-island'
import source from './Avatar.html?raw'

export default webIsland(source, { '@hamur/ui-web/avatar': () => import('@hamur/ui-web/avatar') })
