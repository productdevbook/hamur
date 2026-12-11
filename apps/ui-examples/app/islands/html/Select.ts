import { webIsland } from '../../web-island'
import source from './Select.html?raw'

export default await webIsland(source, { '@hamur/ui-web/select': () => import('@hamur/ui-web/select') })
