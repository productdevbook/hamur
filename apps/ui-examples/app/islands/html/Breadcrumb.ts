import { webIsland } from '../../web-island'
import source from './Breadcrumb.html?raw'

export default await webIsland(source, { '@hamur/ui-web/breadcrumb': () => import('@hamur/ui-web/breadcrumb') })
