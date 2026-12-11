import { webIsland } from '../../web-island'
import source from './Tabs.html?raw'

export default await webIsland(source, { '@hamur/ui-web/tabs': () => import('@hamur/ui-web/tabs') })
