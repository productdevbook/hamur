import { webIsland } from '../../web-island'
import source from './LightboxControlled.html?raw'

export default await webIsland(source, { '@hamur/ui-web/lightbox': () => import('@hamur/ui-web/lightbox') })
