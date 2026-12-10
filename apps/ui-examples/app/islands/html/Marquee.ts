import { webIsland } from '../../web-island'
import source from './Marquee.html?raw'

export default webIsland(source, { '@hamur/ui-web/marquee': () => import('@hamur/ui-web/marquee') })
