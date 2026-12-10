import { webIsland } from '../../web-island'
import source from './Spotlight.html?raw'

export default webIsland(source, { '@hamur/ui-web/spotlight': () => import('@hamur/ui-web/spotlight') })
