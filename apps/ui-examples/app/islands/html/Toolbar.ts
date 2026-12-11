import { webIsland } from '../../web-island'
import source from './Toolbar.html?raw'

export default await webIsland(source, { '@hamur/ui-web/toolbar': () => import('@hamur/ui-web/toolbar') })
