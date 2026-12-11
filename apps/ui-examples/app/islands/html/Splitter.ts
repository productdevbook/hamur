import { webIsland } from '../../web-island'
import source from './Splitter.html?raw'

export default await webIsland(source, { '@hamur/ui-web/splitter': () => import('@hamur/ui-web/splitter') })
