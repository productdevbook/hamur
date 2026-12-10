import { webIsland } from '../../web-island'
import source from './Breadcrumb.html?raw'

export default webIsland(source, { '@hamur/ui-web/breadcrumb': () => import('@hamur/ui-web/breadcrumb') })
