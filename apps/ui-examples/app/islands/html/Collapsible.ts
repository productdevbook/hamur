import { webIsland } from '../../web-island'
import source from './Collapsible.html?raw'

export default webIsland(source, { '@hamur/ui-web/collapsible': () => import('@hamur/ui-web/collapsible') })
