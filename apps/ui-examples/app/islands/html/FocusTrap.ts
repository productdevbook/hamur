import { webIsland } from '../../web-island'
import source from './FocusTrap.html?raw'

export default webIsland(source, { '@hamur/ui-web/focus-trap': () => import('@hamur/ui-web/focus-trap') })
